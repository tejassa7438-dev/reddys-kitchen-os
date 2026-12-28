
export type FeedbackStatus = "New" | "Reviewed";

export interface CustomerFeedback {
  id: string;
  orderId: string;
  customerUid: string;
  customerName: string;
  rating: number;
  comment: string;
  createdAt: string;
  status: FeedbackStatus;
  adminNote?: string;
  updatedAt?: string;
}
