import bcrypt from 'bcryptjs';
import { UserRecord } from '../types/user.types';
import { JobRequest, Bid } from '../types/marketplace.types';
import { buildTrustCardFromInput } from '../services/trustScore.service';

/**
 * Seed data matching the frontend's storage.ts and marketplaceStorage.ts
 */

// ─── Seed Users ───
const adminPasswordHash = bcrypt.hashSync('admin', 10);
const userPasswordHash = bcrypt.hashSync('password123', 10);

export const seedUsers: UserRecord[] = [
  // Admin user
  {
    id: 'user-admin',
    username: 'admin',
    password: adminPasswordHash,
    firstName: 'Admin',
    lastName: 'SaveBid',
    phoneNumber: '9999999999',
    email: 'admin@savebid.in',
    status: 'approved',
    roles: { isRequestor: false, isBidder: false, isAdmin: true },
    createdAt: '2024-01-01T00:00:00Z',
  },
  // Bidder: Ramesh Kumar (Plumber)
  {
    id: 'user-101',
    username: 'ramesh',
    password: userPasswordHash,
    firstName: 'Ramesh',
    lastName: 'Kumar',
    phoneNumber: '9876543210',
    email: 'ramesh.plumber@gmail.com',
    status: 'approved',
    roles: { isRequestor: false, isBidder: true, isAdmin: false },
    bidderProfile: {
      category: 'Plumber',
      aadhaarNumber: 'XXXX-XXXX-8921',
      photoUrl: 'https://images.unsplash.com/photo-1540569014015-19a7be504e3a?w=150&auto=format&fit=crop&q=80',
      experienceYears: 7,
      experienceDetails: '7 years handling residential leaks, bathroom fittings, motor installation, and drainage piping.',
      bio: 'Master plumber serving Indiranagar & Koramangala. 100% genuine parts & 30-day service guarantee.',
      trustCard: buildTrustCardFromInput(
        'Ramesh Kumar',
        'Plumber',
        {
          mobileVerified: true, emailVerified: true, aadhaarVerified: true, selfieVerified: true,
          hasPhoto: true, hasAddress: true, hasExperience: true, hasCategory: true, hasBio: true,
          hasWorkPhotos: true, hasWorkVideos: true, hasClientReferences: true,
          jobsCompletedCount: 64, jobCompletionRate: 98, onTimeArrivalRate: 95, cancellationRate: 1.5,
          averageRating: 4.9, reviewCount: 52,
        },
        'Feb 2024',
        'https://images.unsplash.com/photo-1540569014015-19a7be504e3a?w=150&auto=format&fit=crop&q=80',
        'Master plumber serving Indiranagar & Koramangala. 100% genuine parts.'
      ),
    },
    createdAt: '2024-02-15T10:00:00Z',
  },
  // Bidder: Suresh Verma (Electrician)
  {
    id: 'user-102',
    username: 'suresh',
    password: userPasswordHash,
    firstName: 'Suresh',
    lastName: 'Verma',
    phoneNumber: '9812345678',
    email: 'suresh.electrician@gmail.com',
    status: 'approved',
    roles: { isRequestor: false, isBidder: true, isAdmin: false },
    bidderProfile: {
      category: 'Electrician',
      aadhaarNumber: 'XXXX-XXXX-4432',
      photoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      experienceYears: 5,
      experienceDetails: '5 years experience in building wiring, MCB tripping issues, and inverter installations.',
      bio: 'Licensed ITI Electrician. Prompt arrival with proper thermal insulation safety equipment.',
      trustCard: buildTrustCardFromInput(
        'Suresh Verma',
        'Electrician',
        {
          mobileVerified: true, emailVerified: true, aadhaarVerified: true, selfieVerified: true,
          hasPhoto: true, hasAddress: true, hasExperience: true, hasCategory: true, hasBio: true,
          hasWorkPhotos: true, hasWorkVideos: false, hasClientReferences: true,
          jobsCompletedCount: 38, jobCompletionRate: 94, onTimeArrivalRate: 90, cancellationRate: 3.0,
          averageRating: 4.7, reviewCount: 30,
        },
        'Mar 2024',
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
        'Licensed ITI Electrician.'
      ),
    },
    createdAt: '2024-03-01T12:00:00Z',
  },
  // Bidder: Amit Sharma (Driver)
  {
    id: 'user-103',
    username: 'amit',
    password: userPasswordHash,
    firstName: 'Amit',
    lastName: 'Sharma',
    phoneNumber: '9988776655',
    email: 'amit.driver@gmail.com',
    status: 'approved',
    roles: { isRequestor: false, isBidder: true, isAdmin: false },
    bidderProfile: {
      category: 'Driver',
      aadhaarNumber: 'XXXX-XXXX-9912',
      photoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
      experienceYears: 9,
      experienceDetails: 'Outstation & city driving experience on Automatic & Manual SUVs/Sedans. Clean license.',
      bio: 'Non-smoker, reliable driver for family outstation trips & daily commute.',
      trustCard: buildTrustCardFromInput(
        'Amit Sharma',
        'Driver',
        {
          mobileVerified: true, emailVerified: true, aadhaarVerified: true, selfieVerified: true,
          hasPhoto: true, hasAddress: true, hasExperience: true, hasCategory: true, hasBio: true,
          hasWorkPhotos: true, hasWorkVideos: true, hasClientReferences: true,
          jobsCompletedCount: 110, jobCompletionRate: 99, onTimeArrivalRate: 98, cancellationRate: 0.5,
          averageRating: 5.0, reviewCount: 95,
        },
        'Jan 2024',
        'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
        'Non-smoker, reliable driver for family trips.'
      ),
    },
    createdAt: '2024-04-10T14:30:00Z',
  },
  // Requestor: Pooja Patel
  {
    id: 'user-104',
    username: 'pooja',
    password: userPasswordHash,
    firstName: 'Pooja',
    lastName: 'Patel',
    phoneNumber: '9765432109',
    email: 'pooja.patel@gmail.com',
    status: 'approved',
    roles: { isRequestor: true, isBidder: false, isAdmin: false },
    createdAt: '2024-05-01T09:15:00Z',
  },
];

// ─── Seed Job Requests ───
export const seedRequests: JobRequest[] = [
  {
    id: 'req-1',
    requestorId: 'user-104',
    requestorName: 'Pooja Patel',
    requestorPhone: '9765432109',
    category: 'Plumber',
    title: 'Bathroom Water Pipe Leakage & Tap Replacement',
    media: {
      textDescription: 'Main bathroom tap is leaking continuously near the hot water inlet. Need urgent fixing and washers replaced.',
      photoUrls: ['https://images.unsplash.com/photo-1585704032915-c3400ca199e7?w=400&auto=format&fit=crop&q=80'],
      hasAudioRecording: true,
      hasVideoRecording: false,
    },
    budgetINR: 500,
    location: {
      address: 'Flat 302, Green Glen Layout, Bellandur',
      city: 'Bengaluru',
      pincode: '560103',
    },
    status: 'open',
    createdAt: '2024-05-10T09:00:00Z',
  },
  {
    id: 'req-2',
    requestorId: 'user-104',
    requestorName: 'Pooja Patel',
    requestorPhone: '9765432109',
    category: 'Electrician',
    title: 'Main MCB Tripping Issue & Ceiling Fan Regulator Fix',
    media: {
      textDescription: 'Living room fan regulator is burnt out and causing the main trip switch to trip repeatedly.',
      photoUrls: [],
      hasAudioRecording: false,
      hasVideoRecording: true,
    },
    budgetINR: 400,
    location: {
      address: 'Flat 302, Green Glen Layout, Bellandur',
      city: 'Bengaluru',
      pincode: '560103',
    },
    status: 'open',
    createdAt: '2024-05-11T11:30:00Z',
  },
];

// ─── Seed Bids ───
export const seedBids: Bid[] = [
  {
    id: 'bid-101',
    requestId: 'req-1',
    bidderId: 'user-101',
    bidderName: 'Ramesh Kumar',
    bidderPhone: '9876543210',
    category: 'Plumber',
    quoteAmount: 350,
    estimatedTime: '30 mins',
    proposalMessage: 'Hi Pooja, I am nearby in Koramangala with genuine spare parts. I can reach in 30 mins.',
    status: 'submitted',
    createdAt: '2024-05-10T09:15:00Z',
    chatMessages: [
      {
        id: 'm-1',
        senderId: 'user-101',
        senderName: 'Ramesh Kumar',
        senderRole: 'bidder',
        text: "Hello ma'am, is the main valve accessible outside the apartment?",
        timestamp: '09:16 AM',
      },
      {
        id: 'm-2',
        senderId: 'user-104',
        senderName: 'Pooja Patel',
        senderRole: 'requestor',
        text: 'Yes Ramesh, the control valve is right above the bathroom door.',
        timestamp: '09:18 AM',
      },
    ],
  },
];
