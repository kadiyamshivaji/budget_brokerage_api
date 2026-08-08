// ─── Marketplace Types ───

export type RequestStatus = 'open' | 'awarded' | 'completed';

export type BidStatus = 'submitted' | 'won' | 'rejected';

export interface MediaAttachments {
  textDescription: string;
  photoUrls?: string[];
  audioUrl?: string;
  videoUrl?: string;
  hasAudioRecording?: boolean;
  hasVideoRecording?: boolean;
}

export interface JobRequest {
  id: string;
  requestorId: string;
  requestorName: string;
  requestorPhone: string;
  category: string;
  title: string;
  media: MediaAttachments;
  budgetINR: number;
  location: {
    address: string;
    city: string;
    pincode: string;
  };
  status: RequestStatus;
  selectedBidId?: string;
  winningBidderName?: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'requestor' | 'bidder';
  text: string;
  timestamp: string;
}

export interface Bid {
  id: string;
  requestId: string;
  bidderId: string;
  bidderName: string;
  bidderPhone: string;
  category: string;
  quoteAmount: number;
  estimatedTime: string;
  proposalMessage: string;
  status: BidStatus;
  chatMessages: ChatMessage[];
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'bid_won' | 'new_bid' | 'status_update';
  read: boolean;
  relatedRequestId?: string;
  relatedBidId?: string;
  createdAt: string;
}
