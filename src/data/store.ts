import { UserRecord, BidderProfile } from '../types/user.types';
import { JobRequest, Bid, AppNotification } from '../types/marketplace.types';
import { seedUsers, seedRequests, seedBids } from './seed';
import { supabase, raiseIfError } from '../config/db';

/**
 * PostgREST select string for users. Bidder profiles are attached by
 * `attachBidderProfiles` (a separate query) so no FK relationship is required.
 */
export const USER_SELECT = '*';

/** Cache a one-time warning so logs aren't spammed. */
let warnedBidderUsersUnavailable = false;

/**
 * Fetch bidder_users rows for the given user rows and attach them as
 * `bidder_users` (object or null). If the bidder_users table is not readable
 * with the configured key (missing grants / RLS / missing table), the rows are
 * returned as-is so `mapUserWithBidderRow` can fall back to `users.bidder_profile`.
 */
export async function attachBidderProfiles(userRows: any[]): Promise<any[]> {
  if (!userRows || userRows.length === 0) return userRows || [];

  const ids = Array.from(new Set(userRows.map((r) => r.id).filter(Boolean)));
  if (ids.length === 0) return userRows;

  const { data, error } = await supabase.from('bidder_users').select('*').in('user_id', ids);

  if (error) {
    const unavailable = error.code === '42501' || error.code === '42P01' || error.code === 'PGRST205' || error.code === 'PGRST200';
    if (unavailable) {
      if (!warnedBidderUsersUnavailable) {
        warnedBidderUsersUnavailable = true;
        console.warn('[store] bidder_users not readable — falling back to users.bidder_profile:', error.message);
      }
      return userRows;
    }
    raiseIfError(error);
  }

  const byUserId = new Map<string, any>();
  for (const row of data || []) {
    byUserId.set(row.user_id, row);
  }

  return userRows.map((row) => ({ ...row, bidder_users: byUserId.get(row.id) ?? null }));
}

/** True when a Supabase error means the bidder_users table can't be used. */
function isBidderUsersUnavailable(error: { code?: string } | null): boolean {
  return !!error && ['42501', '42P01', 'PGRST205', 'PGRST200'].includes(error.code || '');
}

/**
 * Save (upsert) a bidder profile. Writes to `bidder_users`; if that table is
 * unavailable with the configured key, falls back to `users.bidder_profile`
 * (a JSONB column used by projects that keep the profile on users).
 *
 * `fields` uses snake_case column names for bidder_users. `legacyProfile` is
 * the camelCase object stored in users.bidder_profile.
 */
export async function saveBidderProfile(
  userId: string,
  fields: Record<string, any>,
  legacyProfile: Record<string, any>,
  mode: 'insert' | 'update' | 'upsert' = 'upsert'
): Promise<void> {
  let err: { code?: string; message?: string } | null = null;

  if (mode === 'insert') {
    const res = await supabase.from('bidder_users').insert({ user_id: userId, ...fields });
    err = res.error;
  } else if (mode === 'update') {
    const res = await supabase.from('bidder_users').update(fields).eq('user_id', userId);
    err = res.error;
  } else {
    // Try update first, then insert if no row existed.
    const existing = await supabase.from('bidder_users').select('user_id').eq('user_id', userId).limit(1);
    if (existing.error) {
      err = existing.error;
    } else if ((existing.data || []).length > 0) {
      const res = await supabase.from('bidder_users').update(fields).eq('user_id', userId);
      err = res.error;
    } else {
      const res = await supabase.from('bidder_users').insert({ user_id: userId, ...fields });
      err = res.error;
    }
  }

  if (!err) return;

  if (isBidderUsersUnavailable(err)) {
    // Fallback: store the profile JSON on users.bidder_profile
    const { error: legacyErr } = await supabase
      .from('users')
      .update({ bidder_profile: legacyProfile })
      .eq('id', userId);
    if (legacyErr) {
      throw { statusCode: 500, message: `Failed to save bidder profile: ${legacyErr.message}` };
    }
    if (!warnedBidderUsersUnavailable) {
      warnedBidderUsersUnavailable = true;
      console.warn('[store] bidder_users not writable — saved profile to users.bidder_profile:', err.message);
    }
    return;
  }

  throw { statusCode: 500, message: `Failed to save bidder profile: ${err.message}` };
}

/** Coerce Postgres/PostgREST booleans ('t'/'f', 'true'/'false', true/false, 1/0) to boolean. */
function toBool(value: any): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    return v === 't' || v === 'true' || v === '1' || v === 'yes';
  }
  return Boolean(value);
}

/** Coerce numeric-ish strings to number when needed. */
function toNumber(value: any): number {
  if (typeof value === 'number') return value;
  const n = parseFloat(String(value ?? '0'));
  return Number.isFinite(n) ? n : 0;
}

/** Safe JSON parse — Supabase jsonb columns usually come back parsed already. */
function parseJson<T>(value: any, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value as T;
}

/** Pull the embedded bidder_users row out of a joined users row. */
function extractBidderRow(row: any): any | undefined {
  const embedded = row.bidder_users ?? row.bidder_users_1 ?? row.bidderUser ?? undefined;
  if (!embedded) return undefined;
  if (Array.isArray(embedded)) return embedded[0];
  return embedded;
}

/**
 * Map a users row (with embedded bidder_users, or legacy bidder_profile json)
 * into the API's UserRecord shape.
 */
export function mapUserWithBidderRow(row: any): UserRecord {
  if (!row) {
    throw { statusCode: 404, message: 'User not found' };
  }

  const bidderRow = extractBidderRow(row);
  // Fallback for projects that keep the profile on users.bidder_profile
  const legacyProfile =
    !bidderRow && row.bidder_profile
      ? parseJson<Partial<BidderProfile> & Record<string, any>>(row.bidder_profile, {})
      : undefined;

  let bidderProfile: BidderProfile | undefined;

  if (bidderRow && bidderRow.category) {
    const hasAddress =
      bidderRow.address_street || bidderRow.address_city || bidderRow.address_state || bidderRow.address_pincode;
    bidderProfile = {
      category: bidderRow.category,
      aadhaarNumber: bidderRow.aadhaar_number || undefined,
      drivingLicenseNumber: bidderRow.driving_license_number || undefined,
      photoUrl: bidderRow.photo_url || undefined,
      aadhaarCardUrl: bidderRow.aadhaar_card_url || undefined,
      selfieUrl: bidderRow.selfie_url || undefined,
      drivingLicenseUrl: bidderRow.driving_license_url || undefined,
      address: hasAddress
        ? {
          street: bidderRow.address_street || '',
          city: bidderRow.address_city || '',
          state: bidderRow.address_state || '',
          pincode: bidderRow.address_pincode || '',
        }
        : undefined,
      experienceYears:
        bidderRow.experience_years !== null && bidderRow.experience_years !== undefined
          ? Number(bidderRow.experience_years)
          : undefined,
      experienceDetails: bidderRow.experience_details || undefined,
      bio: bidderRow.bio || undefined,
      workPhotosUrl: parseJson<string[]>(bidderRow.work_photos_url, []) || [],
      workVideoUrl: bidderRow.work_video_url || undefined,
      trustCard: parseJson<any>(bidderRow.trust_card, undefined),
    };
  } else if (legacyProfile && legacyProfile.category) {
    bidderProfile = {
      category: legacyProfile.category,
      aadhaarNumber: legacyProfile.aadhaarNumber,
      drivingLicenseNumber: legacyProfile.drivingLicenseNumber,
      photoUrl: legacyProfile.photoUrl,
      aadhaarCardUrl: legacyProfile.aadhaarCardUrl,
      selfieUrl: legacyProfile.selfieUrl,
      drivingLicenseUrl: legacyProfile.drivingLicenseUrl,
      address: legacyProfile.address,
      experienceYears: legacyProfile.experienceYears,
      experienceDetails: legacyProfile.experienceDetails,
      bio: legacyProfile.bio,
      workPhotosUrl: legacyProfile.workPhotosUrl || [],
      workVideoUrl: legacyProfile.workVideoUrl,
      trustCard: legacyProfile.trustCard as any,
    };
  }

  const isRequestor = toBool(row.is_requestor);
  const isBidder = toBool(row.is_bidder);
  const isAdmin = toBool(row.is_admin);

  return {
    id: row.id,
    username: row.username,
    password: row.password,
    firstName: row.first_name,
    lastName: row.last_name,
    phoneNumber: row.phone_number !== null && row.phone_number !== undefined ? String(row.phone_number) : '',
    email: row.email || undefined,
    status: row.status,
    adminNote: row.admin_note || undefined,
    roles: {
      isRequestor,
      isBidder,
      isAdmin,
    },
    isRequestor,
    isBidder,
    isAdmin,
    bidderProfile,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
  };
}

export function mapRequestRow(row: any): JobRequest {
  return {
    id: row.id,
    requestorId: row.requestor_id,
    requestorName: row.requestor_name,
    requestorPhone: row.requestor_phone !== null && row.requestor_phone !== undefined ? String(row.requestor_phone) : '',
    category: row.category,
    title: row.title,
    media: parseJson(row.media, {} as any),
    budgetINR: toNumber(row.budget_inr),
    location: parseJson(row.location, {} as any),
    status: row.status,
    selectedBidId: row.selected_bid_id || undefined,
    winningBidderName: row.winning_bidder_name || undefined,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
  };
}

export function mapBidRow(row: any): Bid {
  return {
    id: row.id,
    requestId: row.request_id,
    bidderId: row.bidder_id,
    bidderName: row.bidder_name,
    bidderPhone: row.bidder_phone !== null && row.bidder_phone !== undefined ? String(row.bidder_phone) : '',
    category: row.category,
    quoteAmount: toNumber(row.quote_amount),
    estimatedTime: row.estimated_time,
    proposalMessage: row.proposal_message,
    status: row.status,
    chatMessages: parseJson<any[]>(row.chat_messages, []) || [],
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    bidder: row.bidder || null,
  };
}

export function mapNotificationRow(row: any): AppNotification {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    message: row.message,
    type: row.type,
    read: toBool(row.read),
    relatedRequestId: row.related_request_id || undefined,
    relatedBidId: row.related_bid_id || undefined,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
  };
}

/**
 * Seed the Supabase database with the initial seed data if it is empty.
 *
 * NOTE: Tables must exist first. Run `supabase/schema.sql` (or
 * `src/data/schema.sql`) in the Supabase SQL editor once.
 */
export async function initDatabase(): Promise<void> {
  try {
    const { count, error } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true });

    if (error) {
      console.error('❌ Supabase connection/table check failed:', error.message);
      console.error('   → Ensure tables exist (run src/data/schema.sql in Supabase SQL editor) and that the key has table privileges.');
      return;
    }

    console.log(`✅ Supabase connected (users table reachable, ${count ?? 0} rows)`);

    if ((count ?? 0) > 0) return;

    console.log('🌱 Seeding Supabase with initial seed data...');

    // Seed Users & Bidder Users
    for (const u of seedUsers) {
      const { error: userErr } = await supabase.from('users').insert({
        id: u.id,
        username: u.username,
        password: u.password,
        first_name: u.firstName,
        last_name: u.lastName,
        phone_number: u.phoneNumber,
        email: u.email || null,
        status: u.status,
        admin_note: u.adminNote || null,
        is_requestor: u.roles.isRequestor,
        is_bidder: u.roles.isBidder,
        is_admin: u.roles.isAdmin,
        created_at: u.createdAt,
      });
      if (userErr) {
        console.error(`❌ Failed to seed user ${u.username}:`, userErr.message);
        continue;
      }

      if (u.bidderProfile) {
        const bp = u.bidderProfile;
        const { error: bpErr } = await supabase.from('bidder_users').insert({
          user_id: u.id,
          category: bp.category,
          aadhaar_number: bp.aadhaarNumber || null,
          driving_license_number: bp.drivingLicenseNumber || null,
          photo_url: bp.photoUrl || null,
          aadhaar_card_url: bp.aadhaarCardUrl || null,
          selfie_url: bp.selfieUrl || null,
          driving_license_url: bp.drivingLicenseUrl || null,
          address_street: bp.address?.street || null,
          address_city: bp.address?.city || null,
          address_state: bp.address?.state || null,
          address_pincode: bp.address?.pincode || null,
          experience_years: bp.experienceYears ?? null,
          experience_details: bp.experienceDetails || null,
          bio: bp.bio || null,
          work_photos_url: bp.workPhotosUrl || [],
          work_video_url: bp.workVideoUrl || null,
          trust_card: bp.trustCard,
        });
        if (bpErr) console.error(`❌ Failed to seed bidder profile for ${u.username}:`, bpErr.message);
      }
    }

    // Seed Requests
    for (const r of seedRequests) {
      const { error } = await supabase.from('requests').insert({
        id: r.id,
        requestor_id: r.requestorId,
        requestor_name: r.requestorName,
        requestor_phone: r.requestorPhone,
        category: r.category,
        title: r.title,
        media: r.media,
        budget_inr: r.budgetINR,
        location: r.location,
        status: r.status,
        selected_bid_id: r.selectedBidId || null,
        winning_bidder_name: r.winningBidderName || null,
        created_at: r.createdAt,
      });
      if (error) console.error(`❌ Failed to seed request ${r.id}:`, error.message);
    }

    // Seed Bids
    for (const b of seedBids) {
      const { error } = await supabase.from('bids').insert({
        id: b.id,
        request_id: b.requestId,
        bidder_id: b.bidderId,
        bidder_name: b.bidderName,
        bidder_phone: b.bidderPhone,
        category: b.category,
        quote_amount: b.quoteAmount,
        estimated_time: b.estimatedTime,
        proposal_message: b.proposalMessage,
        status: b.status,
        chat_messages: b.chatMessages,
        created_at: b.createdAt,
      });
      if (error) console.error(`❌ Failed to seed bid ${b.id}:`, error.message);
    }

    console.log('🌱 Supabase seeded with initial users, bidder_users, requests, and bids!');
  } catch (err) {
    console.error('❌ Failed to initialize Supabase database:', err);
  }
}

export { raiseIfError };
