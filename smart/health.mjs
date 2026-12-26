import { reloadly } from "./reloadly.mjs";
const vendor = reloadly();
if (!vendor.enabled) {
  console.log(
    "Gift cards locked. Add the two sandbox keys to .env locally. No request sent.",
  );
  process.exitCode = 2;
} else {
  try {
    const items = await vendor.list();
    if (!items.length)
      throw Error(
        "No eligible products for " +
          vendor.country +
          ". Check the country and sandbox catalog.",
      );
    await vendor.match(items[0]);
    console.log(
      "Authenticated catalog and first product verified. No order placed.",
    );
    console.table(
      items.map(({ country, title, unit }) => ({ country, title, USD: unit })),
    );
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
