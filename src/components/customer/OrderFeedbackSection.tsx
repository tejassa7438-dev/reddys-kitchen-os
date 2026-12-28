
import { useState } from "react";
import { ensureCustomerAuth } from "../../services/firebase";
import { feedbackService } from "../../services/feedbackService";
import type { Order } from "../../types/order";

interface Props {
  order: Order;
}

function OrderFeedbackSection({ order }: Props) {
  const storageKey = `feedbackSubmitted_${order.id}`;

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(
    () => localStorage.getItem(storageKey) === "true"
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (order.status !== "Completed") {
    return null;
  }

  const handleSubmit = async () => {
    if (rating < 1 || rating > 5) {
      setError("Please select a star rating.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const customerUid = await ensureCustomerAuth();

      if (customerUid !== order.customerUid) {
        throw new Error(
          "Customer session mismatch. Please reopen your order using the same browser."
        );
      }

      await feedbackService.submitFeedback({
        orderId: order.id,
        customerUid,
        customerName: order.customerName,
        rating,
        comment: comment.trim(),
        createdAt: new Date().toISOString(),
      });

      localStorage.setItem(storageKey, "true");
      setSubmitted(true);
    } catch (err) {
      console.error("Feedback submission failed:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit feedback. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-6 w-full bg-[#35101a] border border-[#713044] rounded-2xl p-5 sm:p-6">
      <div className="text-center">
        <p className="text-[#e7bd68] text-xs font-bold tracking-[0.25em] uppercase">
          Your experience matters
        </p>

        <h2 className="text-2xl font-black text-[#fff3e5] mt-2">
          Rate Your Experience
        </h2>

        <p className="text-[#c8aeb4] text-sm mt-2">
          Thank you for choosing Reddy's Kitchen. How was your experience?
        </p>
      </div>

      {submitted ? (
        <div className="mt-6 bg-green-950/40 border border-green-700/60 rounded-xl p-5 text-center">
          <p className="text-3xl">❤️</p>
          <p className="text-green-400 font-bold text-lg mt-2">
            Thank you for your feedback!
          </p>
          <p className="text-[#c8aeb4] text-sm mt-1">
            Your review has been received.
          </p>
        </div>
      ) : (
        <>
          <div className="flex justify-center gap-2 mt-7">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                aria-label={`Rate ${star} out of 5 stars`}
                className={`text-4xl sm:text-5xl transition-transform hover:scale-110 ${
                  star <= rating
                    ? "text-[#e7bd68]"
                    : "text-[#713044]"
                }`}
              >
                ★
              </button>
            ))}
          </div>

          <p className="text-center text-[#e7bd68] text-sm font-semibold mt-2">
            {rating === 0
              ? "Tap a star to rate us"
              : `${rating} out of 5 stars`}
          </p>

          <div className="mt-6">
            <label
              htmlFor="feedback-comment"
              className="block text-sm font-semibold text-[#fff3e5] mb-2"
            >
              Tell us more (optional)
            </label>

            <textarea
              id="feedback-comment"
              value={comment}
              onChange={(event) =>
                setComment(event.target.value.slice(0, 1000))
              }
              maxLength={1000}
              rows={4}
              placeholder="What did you enjoy? What can we improve?"
              className="w-full resize-y rounded-xl border border-[#713044] bg-[#250910] text-[#fff3e5] placeholder:text-[#a98b94] p-4 outline-none focus:border-[#e7bd68]"
            />

            <p className="text-right text-xs text-[#a98b94] mt-1">
              {comment.length}/1000
            </p>
          </div>

          {error && (
            <div className="mt-4 bg-red-950/50 border border-red-700 rounded-xl p-3 text-red-300 text-sm">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || rating === 0}
            className="mt-5 w-full rounded-xl bg-gradient-to-r from-red-700 to-red-600 hover:from-red-600 hover:to-red-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-4 transition active:scale-[0.98]"
          >
            {submitting ? "Submitting..." : "Submit Feedback"}
          </button>
        </>
      )}
    </section>
  );
}

export default OrderFeedbackSection;
