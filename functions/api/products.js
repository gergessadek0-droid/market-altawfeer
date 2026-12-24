export async function onRequest({ request, env }) {
  const key = "products";
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-admin-pin"
  };
  const json = (data, status = 200) =>
    new Response(JSON.stringify(data), { status, headers });

  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (!env.PRODUCTS) return json({ error: "قاعدة المنتجات PRODUCTS غير مربوطة" }, 500);

  try {
    let products = await env.PRODUCTS.get(key, "json");
    if (!Array.isArray(products)) {
      const seed = await fetch(new URL("/seed-products.json", request.url));
      if (!seed.ok) throw new Error("تعذر تحميل المنتجات الأولية");
      products = await seed.json();
      if (!Array.isArray(products)) products = [];
      await env.PRODUCTS.put(key, JSON.stringify(products));
    }

    if (request.method === "GET") return json({ products });

    const pin = request.headers.get("x-admin-pin");
    if (!env.ADMIN_PIN || pin !== env.ADMIN_PIN) {
      return json({ error: "رمز الإدارة غير صحيح" }, 401);
    }

    if (request.method === "PUT" || request.method === "POST") {
      const body = await request.json();

      // دعم لوحة الإدارة: إضافة أو تحديث منتج واحد.
      if (body && body.product && typeof body.product === "object") {
        const product = body.product;
        if (!product.id || !String(product.name || "").trim()) {
          return json({ error: "اسم المنتج ورقمه مطلوبان" }, 400);
        }
        const index = products.findIndex(p => String(p.id) === String(product.id));
        if (index >= 0) products[index] = { ...products[index], ...product };
        else products.push(product);
      } else if (Array.isArray(body)) {
        products = body;
      } else if (body && Array.isArray(body.products)) {
        products = body.products;
      } else {
        return json({ error: "بيانات المنتج غير صحيحة" }, 400);
      }

      await env.PRODUCTS.put(key, JSON.stringify(products));
      return json({ success: true, message: "تم حفظ المنتجات بنجاح", products });
    }

    if (request.method === "DELETE") {
      const body = await request.json().catch(() => ({}));
      if (!body.id) return json({ error: "رقم المنتج مطلوب للحذف" }, 400);
      products = products.filter(p => String(p.id) !== String(body.id));
      await env.PRODUCTS.put(key, JSON.stringify(products));
      return json({ success: true, products });
    }

    return json({ error: "طريقة الطلب غير مدعومة" }, 405);
  } catch (error) {
    return json({ error: error.message || "حدث خطأ أثناء حفظ المنتجات" }, 500);
  }
}