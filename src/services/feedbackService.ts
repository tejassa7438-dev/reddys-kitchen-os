
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import { db, customerDb } from "./firebase";
import type { CustomerFeedback } from "../types/feedback";

const staffFeedbackCollection = collection(db, "feedback");

const customerFeedbackCollection = collection(
  customerDb,
  "feedback"
);

export const feedbackService = {
  async submitFeedback(
    feedback: Omit<CustomerFeedback, "id" | "status">
  ): Promise<void> {
    if (!feedback.orderId) {
      throw new Error("Order ID is required.");
    }

    if (
      !Number.isInteger(feedback.rating) ||
      feedback.rating < 1 ||
      feedback.rating > 5
    ) {
      throw new Error("Rating must be between 1 and 5 stars.");
    }

    if (feedback.comment.length > 1000) {
      throw new Error("Feedback cannot exceed 1000 characters.");
    }

    const feedbackRef = doc(
      customerFeedbackCollection,
      feedback.orderId
    );

    await setDoc(feedbackRef, {
      ...feedback,
      id: feedback.orderId,
      status: "New",
    });
  },

  subscribeToFeedback(
    callback: (feedback: CustomerFeedback[]) => void,
    onError?: (error: Error) => void
  ) {
    const feedbackQuery = query(
      staffFeedbackCollection,
      orderBy("createdAt", "desc")
    );

    return onSnapshot(
      feedbackQuery,
      (snapshot) => {
        const feedback = snapshot.docs.map((item) => ({
          ...(item.data() as CustomerFeedback),
          id: item.id,
        }));

        callback(feedback);
      },
      (error) => {
        console.error("Feedback subscription error:", error);
        onError?.(error);
      }
    );
  },

  async updateFeedbackStatus(
    feedbackId: string,
    status: "New" | "Reviewed",
    adminNote = ""
  ): Promise<void> {
    if (!feedbackId) {
      throw new Error("Feedback ID is required.");
    }

    await updateDoc(
      doc(db, "feedback", feedbackId),
      {
        status,
        adminNote,
        updatedAt: new Date().toISOString(),
      }
    );
  },
};
