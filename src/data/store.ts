import fs from 'fs';
import path from 'path';
import { query } from '../config/db';
import { UserRecord, BidderProfile } from '../types/user.types';
import { JobRequest, Bid, AppNotification } from '../types/marketplace.types';
import { seedUsers, seedRequests, seedBids } from './seed';

export const USER_SELECT_SQL = `
  SELECT 
    u.id, u.username, u.password, u.first_name, u.last_name, u.phone_number, u.email, u.status, u.admin_note, u.is_requestor, u.is_bidder, u.is_admin, u.created_at,
    b.category AS b_category, b.aadhaar_number, b.driving_license_number, b.photo_url, b.aadhaar_card_url, b.selfie_url, b.driving_license_url,
    b.address_street, b.address_city, b.address_state, b.address_pincode, 
    b.experience_years, b.experience_details, b.bio AS b_bio, b.work_photos_url, b.work_video_url, b.trust_card
  FROM users u
  LEFT JOIN bidder_users b ON u.id = b.user_id
`;

export function mapUserWithBidderRow(row: any): UserRecord {
  let bidderProfile: BidderProfile | undefined;

  if (row.b_category) {
    const hasAddress = row.address_street || row.address_city || row.address_state || row.address_pincode;
    bidderProfile = {
      category: row.b_category,
      aadhaarNumber: row.aadhaar_number || undefined,
      drivingLicenseNumber: row.driving_license_number || undefined,
      photoUrl: row.photo_url || undefined,
      aadhaarCardUrl: row.aadhaar_card_url || undefined,
      selfieUrl: row.selfie_url || undefined,
      drivingLicenseUrl: row.driving_license_url || undefined,
      address: hasAddress ? {
        street: row.address_street || '',
        city: row.address_city || '',
        state: row.address_state || '',
        pincode: row.address_pincode || '',
      } : undefined,
      experienceYears: row.experience_years !== null && row.experience_years !== undefined ? Number(row.experience_years) : undefined,
      experienceDetails: row.experience_details || undefined,
      bio: row.b_bio || undefined,
      workPhotosUrl: row.work_photos_url || [],
      workVideoUrl: row.work_video_url || undefined,
      trustCard: typeof row.trust_card === 'string' ? JSON.parse(row.trust_card) : row.trust_card,
    };
  }

  return {
    id: row.id,
    username: row.username,
    password: row.password,
    firstName: row.first_name,
    lastName: row.last_name,
    phoneNumber: row.phone_number,
    email: row.email || undefined,
    status: row.status,
    adminNote: row.admin_note || undefined,
    roles: {
      isRequestor: Boolean(row.is_requestor),
      isBidder: Boolean(row.is_bidder),
      isAdmin: Boolean(row.is_admin),
    },
    isRequestor: Boolean(row.is_requestor),
    isBidder: Boolean(row.is_bidder),
    isAdmin: Boolean(row.is_admin),
    bidderProfile,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
  };
}

export function mapRequestRow(row: any): JobRequest {
  return {
    id: row.id,
    requestorId: row.requestor_id,
    requestorName: row.requestor_name,
    requestorPhone: row.requestor_phone,
    category: row.category,
    title: row.title,
    media: typeof row.media === 'string' ? JSON.parse(row.media) : row.media,
    budgetINR: parseFloat(row.budget_inr),
    location: typeof row.location === 'string' ? JSON.parse(row.location) : row.location,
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
    bidderPhone: row.bidder_phone,
    category: row.category,
    quoteAmount: parseFloat(row.quote_amount),
    estimatedTime: row.estimated_time,
    proposalMessage: row.proposal_message,
    status: row.status,
    chatMessages:
      typeof row.chat_messages === 'string'
        ? JSON.parse(row.chat_messages)
        : (row.chat_messages || []),
    createdAt: row.created_at
      ? new Date(row.created_at).toISOString()
      : new Date().toISOString(),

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
    read: row.read,
    relatedRequestId: row.related_request_id || undefined,
    relatedBidId: row.related_bid_id || undefined,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
  };
}

/**
 * Initialize PostgreSQL tables and seed data if empty.
 */
export async function initDatabase(): Promise<void> {
  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await query(schemaSql);
    await query('ALTER TABLE bidder_users ADD COLUMN IF NOT EXISTS driving_license_url TEXT;');
    console.log('✅ PostgreSQL Schema initialized successfully');

    // Check if users exist
    const { rows } = await query('SELECT COUNT(*)::int AS count FROM users');
    if (rows[0].count === 0) {
      console.log('🌱 Seeding database with initial seed data...');

      // Seed Users & Bidder Users
      for (const u of seedUsers) {
        await query(
          `INSERT INTO users (id, username, password, first_name, last_name, phone_number, email, status, admin_note, is_requestor, is_bidder, is_admin, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
          [
            u.id,
            u.username,
            u.password,
            u.firstName,
            u.lastName,
            u.phoneNumber,
            u.email || null,
            u.status,
            u.adminNote || null,
            u.roles.isRequestor,
            u.roles.isBidder,
            u.roles.isAdmin,
            u.createdAt,
          ]
        );

        if (u.bidderProfile) {
          const bp = u.bidderProfile;
          await query(
            `INSERT INTO bidder_users (user_id, category, aadhaar_number, driving_license_number, photo_url, aadhaar_card_url, selfie_url, driving_license_url, address_street, address_city, address_state, address_pincode, experience_years, experience_details, bio, work_photos_url, work_video_url, trust_card)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
            [
              u.id,
              bp.category,
              bp.aadhaarNumber || null,
              bp.drivingLicenseNumber || null,
              bp.photoUrl || null,
              bp.aadhaarCardUrl || null,
              bp.selfieUrl || null,
              bp.drivingLicenseUrl || null,
              bp.address?.street || null,
              bp.address?.city || null,
              bp.address?.state || null,
              bp.address?.pincode || null,
              bp.experienceYears || null,
              bp.experienceDetails || null,
              bp.bio || null,
              bp.workPhotosUrl || [],
              bp.workVideoUrl || null,
              JSON.stringify(bp.trustCard),
            ]
          );
        }
      }

      // Seed Requests
      for (const r of seedRequests) {
        await query(
          `INSERT INTO requests (id, requestor_id, requestor_name, requestor_phone, category, title, media, budget_inr, location, status, selected_bid_id, winning_bidder_name, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
          [
            r.id,
            r.requestorId,
            r.requestorName,
            r.requestorPhone,
            r.category,
            r.title,
            JSON.stringify(r.media),
            r.budgetINR,
            JSON.stringify(r.location),
            r.status,
            r.selectedBidId || null,
            r.winningBidderName || null,
            r.createdAt,
          ]
        );
      }

      // Seed Bids
      for (const b of seedBids) {
        await query(
          `INSERT INTO bids (id, request_id, bidder_id, bidder_name, bidder_phone, category, quote_amount, estimated_time, proposal_message, status, chat_messages, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            b.id,
            b.requestId,
            b.bidderId,
            b.bidderName,
            b.bidderPhone,
            b.category,
            b.quoteAmount,
            b.estimatedTime,
            b.proposalMessage,
            b.status,
            JSON.stringify(b.chatMessages),
            b.createdAt,
          ]
        );
      }

      console.log('🌱 Database seeded with initial users, bidder_users, requests, and bids!');
    }
  } catch (err) {
    console.error('❌ Failed to initialize PostgreSQL database:', err);
  }
}
