"use client";
import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { dataStore } from "@/lib/dataStore";
import type { Product, PublicCollection } from "@/lib/types";
import styles from "./NavMegaMenu.module.css";

export type MegaMenuKey = "collections" | "men" | "women" | "custom";

type MenuLink = { label: string; href: string };
type MenuColumn = { heading: string; links: MenuLink[] };
type MenuCard = { kicker: string; title: string; href: string; image?: string };

const EMPTY_PRODUCTS: Product[] = [];
const EMPTY_COLLECTIONS: PublicCollection[] = [];

function wearMatches(p: Product, wear: "men" | "women") {
  return p.wearTag === (wear === "men" ? "mens" : "womens") || p.wearTag === "unisex";
}

/** Same matching the collection pages use (slug, name, or slug with spaces). */
export function pieceInCollection(p: Product, c: { slug?: string; name?: string }) {
  const cat = p.category?.toLowerCase();
  const slug = c.slug?.toLowerCase();
  const name = c.name?.toLowerCase();
  return (
    (!!cat && (cat === slug || cat === name || cat === slug?.replace(/-/g, " "))) ||
    (!!name && p.categoryName?.toLowerCase() === name)
  );
}

function pieceHref(p: Product) {
  return `/shop/${p.slug || p.id}`;
}

function useMenuData() {
  const products = useSyncExternalStore(dataStore.subscribe, dataStore.getProducts, () => EMPTY_PRODUCTS);
  const allProducts = useSyncExternalStore(
    dataStore.subscribe,
    dataStore.getAllProductsIncludingBespoke,
    () => EMPTY_PRODUCTS,
  );
  const collections = useSyncExternalStore(dataStore.subscribe, dataStore.getCollections, () => EMPTY_COLLECTIONS);
  return { products, allProducts, collections };
}

function collectionCard(c: PublicCollection, fallback?: string): MenuCard {
  return { kicker: "Collection", title: c.name, href: `/collection/${c.slug}`, image: c.image || fallback };
}

/** Builds the columns and picture cards for one dropdown from live shop data. */
function buildMenu(
  key: MegaMenuKey,
  { products, allProducts, collections }: ReturnType<typeof useMenuData>,
): { columns: MenuColumn[]; cards: MenuCard[] } {
  const firstImageIn = (c: PublicCollection, list: Product[]) => list.find((p) => pieceInCollection(p, c) && p.image)?.image;

  if (key === "men" || key === "women") {
    const word = key === "men" ? "Men" : "Women";
    const pieces = products.filter((p) => wearMatches(p, key));
    const inCollections = collections.filter((c) => pieces.some((p) => pieceInCollection(p, c)));
    const columns: MenuColumn[] = [
      {
        heading: `Shop ${word.toLowerCase()}`,
        links: [
          { label: `All ${word.toLowerCase()}'s pieces`, href: `/shop?wear=${key}` },
          { label: "Made to order", href: "/custom" },
          { label: "Bespoke fittings", href: "/bespoke" },
        ],
      },
    ];
    if (inCollections.length) {
      columns.push({
        heading: "By collection",
        links: inCollections.map((c) => ({ label: c.name, href: `/shop?wear=${key}&collection=${c.slug}` })),
      });
    }
    let cards = inCollections.slice(0, 2).map((c) => ({
      ...collectionCard(c, firstImageIn(c, pieces)),
      href: `/shop?wear=${key}&collection=${c.slug}`,
    }));
    if (cards.length < 2) {
      cards = cards.concat(
        pieces
          .filter((p) => p.image && !cards.some((c) => c.image === p.image))
          .slice(0, 2 - cards.length)
          .map((p) => ({ kicker: word, title: p.name, href: pieceHref(p), image: p.image })),
      );
    }
    return { columns, cards };
  }

  if (key === "collections") {
    return {
      columns: [
        {
          heading: "Collections",
          links: [
            ...collections.map((c) => ({ label: c.name, href: `/collection/${c.slug}` })),
            { label: "View all collections", href: "/collection" },
          ],
        },
      ],
      cards: collections.length
        ? collections.slice(0, 2).map((c) => collectionCard(c, firstImageIn(c, products)))
        : // No collections yet: show two featured pieces instead of an empty panel.
          [...products.filter((p) => p.featured), ...products.filter((p) => !p.featured)]
            .filter((p) => p.image)
            .slice(0, 2)
            .map((p) => ({ kicker: "New in", title: p.name, href: pieceHref(p), image: p.image })),
    };
  }

  // custom
  const mto = allProducts.filter((p) => p.isPublished && p.fulfillmentMode === "made_to_order_only" && p.image);
  const picks = [...mto.filter((p) => p.showOnBespokePage), ...mto.filter((p) => !p.showOnBespokePage)];
  let cards: MenuCard[] = picks
    .slice(0, 2)
    .map((p) => ({ kicker: "Made to order", title: p.name, href: pieceHref(p), image: p.image }));
  if (cards.length < 2) {
    cards = cards.concat(
      collections.slice(0, 2 - cards.length).map((c) => collectionCard(c, firstImageIn(c, products))),
    );
  }
  return {
    columns: [
      {
        heading: "Custom",
        links: [
          { label: "Made to order pieces", href: "/custom" },
          { label: "Book a bespoke consultation", href: "/bespoke" },
        ],
      },
    ],
    cards,
  };
}

/**
 * Full-width dropdown under the header (desktop and tablet), like the Maxhosa reference:
 * text columns on the left, two picture cards on the right.
 */
export default function NavMegaMenu({
  openKey,
  onNavigate,
  onPointerEnter,
  onPointerLeave,
}: {
  openKey: MegaMenuKey | null;
  onNavigate: () => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
}) {
  const data = useMenuData();
  const menus = useMemo(
    () =>
      (["collections", "men", "women", "custom"] as MegaMenuKey[]).map((key) => ({
        key,
        ...buildMenu(key, data),
      })),
    [data],
  );

  return (
    <div
      className={`${styles.panel} ${openKey ? styles.panelOpen : ""}`}
      onMouseEnter={onPointerEnter}
      onMouseLeave={onPointerLeave}
      aria-hidden={!openKey}
    >
      {menus.map(({ key, columns, cards }) => (
        <div
          key={key}
          id={`mega-${key}`}
          className={`${styles.inner} ${openKey === key ? styles.innerActive : ""}`}
          hidden={openKey !== key}
        >
          <div className={styles.columns}>
            {columns.map((col) => (
              <div key={col.heading} className={styles.column}>
                <p className={styles.heading}>{col.heading}</p>
                <ul className={styles.list}>
                  {col.links.map((l) => (
                    <li key={l.href + l.label}>
                      <Link href={l.href} className={styles.link} onClick={onNavigate}>
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className={styles.cards}>
            {cards.map((c) => (
              <Link key={c.href + c.title} href={c.href} className={styles.card} onClick={onNavigate}>
                {c.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.image} alt="" className={styles.cardImage} loading="lazy" />
                ) : (
                  <span className={styles.cardBlank} />
                )}
                <span className={styles.cardText}>
                  <span className={styles.cardKicker}>{c.kicker}</span>
                  <span className={styles.cardTitle}>{c.title}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
