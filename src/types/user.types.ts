// ─── User & Auth Types ───

export type UserRole = 'requestor' | 'bidder';

export type UserStatus = 'pending' | 'approved' | 'rejected';

export type TrustBadgeTier =
  | 'New Member'
  | 'Verified Member'
  | 'Trusted Professional'
  | 'Gold Professional'
  | 'Elite Professional';

export interface VerificationBadges {
  mobileVerified: boolean;
  emailVerified: boolean;
  aadhaarVerified: boolean;
  selfieVerified: boolean;
  profileVerified: boolean;
  workRecordsVerified: boolean;
}

export interface PerformanceMetrics {
  rating: number;
  totalJobsCompleted: number;
  repeatCustomerPercentage: number;
  responseRatePercentage: number;
  jobCompletionRatePercentage: number;
  cancellationRatePercentage: number;
  onTimeArrivalRatePercentage: number;
  reviewCount: number;
}

export interface TrustScoreBreakdown {
  identityVerification: {
    points: number;
    mobile: number;
    email: number;
    aadhaar: number;
    selfie: number;
  };
  profileCompleteness: {
    points: number;
    photo: number;
    address: number;
    experience: number;
    categories: number;
    bio: number;
  };
  previousWorkRecords: {
    points: number;
    photos: number;
    videos: number;
    references: number;
  };
  platformPerformance: {
    points: number;
    jobsCompleted: number;
    completionRate: number;
    onTimeRate: number;
    cancellationRate: number;
  };
  customerReviews: {
    points: number;
    averageRating: number;
    numberOfReviews: number;
  };
  totalScore: number;
}

export interface TrustCardData {
  name: string;
  profession: string;
  trustScore: number;
  trustBadge: TrustBadgeTier;
  verificationBadges: VerificationBadges;
  performanceMetrics: PerformanceMetrics;
  scoreBreakdown: TrustScoreBreakdown;
  memberSince: string;
  avatarUrl?: string;
  bio?: string;
  workPhotosUrl?: string[];
  workVideoUrl?: string;
}

export interface BidderProfile {
  category: string;
  aadhaarNumber?: string;
  drivingLicenseNumber?: string;
  photoUrl?: string;
  aadhaarCardUrl?: string;
  selfieUrl?: string;
  drivingLicenseUrl?: string;
  address?: {
    street: string;
    city: string;
    state: string;
    pincode: string;
  };
  experienceYears?: number;
  experienceDetails?: string;
  bio?: string;
  workPhotosUrl?: string[];
  workVideoUrl?: string;
  clientReference?: {
    name: string;
    phone: string;
    note: string;
  };
  trustCard: TrustCardData;
}

export interface UserRecord {
  id: string;
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email?: string;
  status: UserStatus;
  adminNote?: string;
  roles: {
    isRequestor: boolean;
    isBidder: boolean;
    isAdmin: boolean;
  };
  isRequestor?: boolean;
  isBidder?: boolean;
  isAdmin?: boolean;
  bidderProfile?: BidderProfile;
  createdAt: string;
}

export interface CalculationInput {
  mobileVerified?: boolean;
  emailVerified?: boolean;
  aadhaarVerified?: boolean;
  selfieVerified?: boolean;
  hasPhoto?: boolean;
  hasAddress?: boolean;
  hasExperience?: boolean;
  hasCategory?: boolean;
  hasBio?: boolean;
  hasWorkPhotos?: boolean;
  hasWorkVideos?: boolean;
  hasClientReferences?: boolean;
  jobsCompletedCount?: number;
  jobCompletionRate?: number;
  onTimeArrivalRate?: number;
  cancellationRate?: number;
  averageRating?: number;
  reviewCount?: number;
}
