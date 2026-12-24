
export async function onRequest({ request, env }) {
  const key = "products";

  if (!env.PRODUCTS) {
    return Response.json(
      { error: "قاعدة المنتجات PRODUCTS غير مربوطة" },
      { status: 500 }
    );
  }

  const method = request.method;

  try {
    let products = await env.PRODUCTS.get(key, "json");

    if (!Array.isArray(products)) {
      const seed = await fetch(new URL("/seed-products.json", request.url));
      if (!seed.ok) throw new Error("تعذر تحميل المنتجات الأولية");

      products = await seed.json();
      await env.PRODUCTS.put(key, JSON.stringify(products));
    }

    if (method === "GET") {
      return Response.json({ products });
    }

    const pin = request.headers.get("x-admin-pin");

    if (!env.ADMIN_PIN || pin !== env.ADMIN_PIN) {
      return Response.json(
        { error: "رمز الإدارة غير صحيح" },
        { status: 401 }
      );
    }

    const body = await request.json();

    if (method === "PUT") {
      const p = body.product;

      if (!p || !p.id || !p.name || !Number.isFinite(Number(p.price))) {
        return Response.json(
          { error: "بيانات المنتج غير صحيحة" },
          { status: 400 }
        );
      }

      const index = products.findIndex(
        item => String(item.id) === String(p.id)
      );

      if (index >= 0) {
        products[index] = p;
      } else {
        products.push(p);
      }
    } else if (method === "DELETE") {
      products = products.filter(
        p => String(p.id) !== String(body.id)
      );
    } else {
      return new Response("Method Not Allowed", { status: 405 });
    }

    await env.PRODUCTS.put(key, JSON.stringify(products));

    return Response.json({ products });
  } catch (error) {
    return Response.json(
      { error: error.message || "حدث خطأ في الخادم" },
      { status: 500 }
    );
  }
}
