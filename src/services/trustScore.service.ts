import {
  TrustBadgeTier,
  TrustCardData,
  TrustScoreBreakdown,
  VerificationBadges,
  PerformanceMetrics,
  CalculationInput,
} from '../types/user.types';

/**
 * Calculate the 0-100 trust score across 5 categories.
 * Ported from the frontend's trustScore.ts
 */
export function calculateTrustScore(input: CalculationInput): TrustScoreBreakdown {
  // 1. Identity Verification (30 Points Max)
  const mobilePts = input.mobileVerified ? 5 : 0;
  const emailPts = input.emailVerified ? 5 : 0;
  const aadhaarPts = input.aadhaarVerified ? 15 : 0;
  const selfiePts = input.selfieVerified ? 5 : 0;
  const identityPts = mobilePts + emailPts + aadhaarPts + selfiePts;

  // 2. Profile Completeness (15 Points Max)
  const photoPts = input.hasPhoto ? 3 : 0;
  const addressPts = input.hasAddress ? 3 : 0;
  const expPts = input.hasExperience ? 3 : 0;
  const categoryPts = input.hasCategory ? 3 : 0;
  const bioPts = input.hasBio ? 3 : 0;
  const profilePts = photoPts + addressPts + expPts + categoryPts + bioPts;

  // 3. Previous Work Records (20 Points Max)
  const workPhotosPts = input.hasWorkPhotos ? 10 : 0;
  const workVideosPts = input.hasWorkVideos ? 5 : 0;
  const clientRefPts = input.hasClientReferences ? 5 : 0;
  const workRecordsPts = workPhotosPts + workVideosPts + clientRefPts;

  // 4. Platform Performance (25 Points Max)
  const jobsCount = input.jobsCompletedCount ?? 0;
  const completionRatePct = input.jobCompletionRate ?? 100;
  const onTimePct = input.onTimeArrivalRate ?? 100;
  const cancelPct = input.cancellationRate ?? 0;

  let jobsPts = Math.min(10, Math.floor(jobsCount / 2));
  if (jobsCount > 0 && jobsPts === 0) jobsPts = 2;

  let completionPts = 5;
  if (completionRatePct < 80) completionPts = 2;
  else if (completionRatePct < 90) completionPts = 3;
  else if (completionRatePct < 95) completionPts = 4;

  let onTimePts = 5;
  if (onTimePct < 70) onTimePts = 2;
  else if (onTimePct < 80) onTimePts = 3;
  else if (onTimePct < 90) onTimePts = 4;

  let cancelPts = 5;
  if (cancelPct > 15) cancelPts = 1;
  else if (cancelPct > 10) cancelPts = 2;
  else if (cancelPct > 5) cancelPts = 3;
  else if (cancelPct > 3) cancelPts = 4;

  const performancePts = jobsPts + completionPts + onTimePts + cancelPts;

  // 5. Customer Reviews (10 Points Max)
  const rating = input.averageRating ?? 5.0;
  const numReviews = input.reviewCount ?? 0;

  const avgRatingPts = Math.min(5, Math.round((rating / 5) * 5));

  let numReviewsPts = Math.min(5, Math.floor(numReviews / 5));
  if (numReviews > 0 && numReviewsPts === 0) numReviewsPts = 1;

  const reviewsPts = avgRatingPts + numReviewsPts;

  const totalScore = Math.min(
    100,
    identityPts + profilePts + workRecordsPts + performancePts + reviewsPts
  );

  return {
    identityVerification: {
      points: identityPts,
      mobile: mobilePts,
      email: emailPts,
      aadhaar: aadhaarPts,
      selfie: selfiePts,
    },
    profileCompleteness: {
      points: profilePts,
      photo: photoPts,
      address: addressPts,
      experience: expPts,
      categories: categoryPts,
      bio: bioPts,
    },
    previousWorkRecords: {
      points: workRecordsPts,
      photos: workPhotosPts,
      videos: workVideosPts,
      references: clientRefPts,
    },
    platformPerformance: {
      points: performancePts,
      jobsCompleted: jobsPts,
      completionRate: completionPts,
      onTimeRate: onTimePts,
      cancellationRate: cancelPts,
    },
    customerReviews: {
      points: reviewsPts,
      averageRating: avgRatingPts,
      numberOfReviews: numReviewsPts,
    },
    totalScore,
  };
}

/**
 * Determine the badge tier from a trust score.
 */
export function getTrustBadgeTier(score: number): TrustBadgeTier {
  if (score >= 91) return 'Elite Professional';
  if (score >= 81) return 'Gold Professional';
  if (score >= 61) return 'Trusted Professional';
  if (score >= 41) return 'Verified Member';
  return 'New Member';
}

/**
 * Build a complete TrustCardData object from calculation inputs.
 */
export function buildTrustCardFromInput(
  name: string,
  profession: string,
  input: CalculationInput,
  overrideMemberSince?: string,
  avatarUrl?: string,
  bio?: string,
  workPhotosUrl?: string[],
  workVideoUrl?: string
): TrustCardData {
  const scoreBreakdown = calculateTrustScore(input);
  const totalScore = scoreBreakdown.totalScore;
  const trustBadge = getTrustBadgeTier(totalScore);

  const verificationBadges: VerificationBadges = {
    mobileVerified: !!input.mobileVerified,
    emailVerified: !!input.emailVerified,
    aadhaarVerified: !!input.aadhaarVerified,
    selfieVerified: !!input.selfieVerified,
    profileVerified: !!(input.hasPhoto && input.hasAddress && input.hasCategory),
    workRecordsVerified: !!(input.hasWorkPhotos || input.hasWorkVideos),
  };

  const performanceMetrics: PerformanceMetrics = {
    rating: input.averageRating ?? 4.9,
    totalJobsCompleted: input.jobsCompletedCount ?? 28,
    repeatCustomerPercentage: 35,
    responseRatePercentage: 98,
    jobCompletionRatePercentage: input.jobCompletionRate ?? 98,
    cancellationRatePercentage: input.cancellationRate ?? 2,
    onTimeArrivalRatePercentage: input.onTimeArrivalRate ?? 96,
    reviewCount: input.reviewCount ?? 24,
  };

  return {
    name,
    profession,
    trustScore: totalScore,
    trustBadge,
    verificationBadges,
    performanceMetrics,
    scoreBreakdown,
    memberSince: overrideMemberSince || new Date().toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
    avatarUrl,
    bio,
    workPhotosUrl,
    workVideoUrl,
  };
}
