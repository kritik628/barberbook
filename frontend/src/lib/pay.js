import { api } from "./api";

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not open the payment window. Check your internet."));
    document.head.appendChild(script);
  });
}

// Opens the Razorpay window. Returns true if paid, false if the customer closed it.
export async function payForBooking(booking, user) {
  const [order] = await Promise.all([
    api("/payments/order", { method: "POST", body: { bookingId: booking.id } }),
    loadRazorpay(),
  ]);
  return new Promise((resolve, reject) => {
    new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amountPaise,
      currency: "INR",
      name: "BarberBook",
      prefill: { name: user.name, contact: user.phone },
      theme: { color: "#f5c542" },
      modal: { ondismiss: () => resolve(false) },
      // Razorpay gives us 3 values. The SERVER checks the signature, not the browser.
      handler: ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) =>
        api("/payments/verify", {
          method: "POST",
          body: { razorpay_order_id, razorpay_payment_id, razorpay_signature },
        }).then(() => resolve(true), reject),
    }).open();
  });
}
