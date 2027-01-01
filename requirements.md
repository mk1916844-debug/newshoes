# Requirements — New Shoes

- Permanent published website for the existing New Shoes store (imported from owner's GitHub repo `mk1916844-debug/newshoes`, commit 95cc161).
- Preserve all existing behavior: catalog/search/filters, cart & wishlist, checkout (COD / Vodafone Cash / InstaPay + coupons), customer orders & returns tracking, verified reviews, price/stock alerts, admin dashboard (accounting, analytics, returns, stock alerts, shipping rates), WhatsApp support, size guide.
- Preserve 5-second brand intro (once per session, skippable, skipped for admin deep-links, reduced-motion aware) and photo-grade 3D viewer.
- Keep owner's Firebase backend, data, rules, and env-based email/admin config unchanged; do not invent Manus DB/Auth replacement.
- Success: site builds clean, Preview serves the store, checkpoint saved on Manus `main`, and a publication is submitted for a stable live URL.
