"use client";
import Link from "next/link";
import { getCardFulfillmentSummary } from "@/lib/variantUtils";
import type { Product } from "@/lib/types";
import { Clock } from "lucide-react";
import ProductMedia from "@/components/shop/ProductMedia";
import shopStyles from "@/app/shop/ShopClient.module.css";
import productStyles from "@/app/shop/[slug]/ProductClient.module.css";
import QuickViewButton from "@/components/shop/QuickViewButton";

interface ProductSuggestionsProps {
  suggestedProducts: Product[];
  suggestionPhrase: string;
  setQuickViewPiece: (piece: Product) => void;
  formatPrice: (price: number | string) => string;
  marginTop?: string;
  paddingBottom?: string;
}

export default function ProductSuggestions({
  suggestedProducts,
  suggestionPhrase,
  setQuickViewPiece,
  formatPrice,
  marginTop,
  paddingBottom
}: ProductSuggestionsProps) {
  if (suggestedProducts.length === 0) return null;

  return (
    <div className={productStyles.suggestionsSection} style={{ marginTop, background: "var(--color-bg)", paddingBottom }}>
      <div className="container">
        <div className={productStyles.suggestionsHeader}>
          <h2 className={productStyles.suggestionsTitle}>{suggestionPhrase}</h2>
          <Link href="/shop" className={productStyles.seeAllLink}>See all pieces →</Link>
        </div>
        <div className={productStyles.suggestionsGrid}>
          {suggestedProducts.map((item) => {

            return (
              <article key={item.id} className={productStyles.suggestCard}>
                <div style={{ position: "relative" }}>
                  <div className={productStyles.suggestImgWrap}>
                  {item.hoverImage ? (
                    <>
                      <ProductMedia src={item.image} alt={item.name} className={productStyles.suggestImgPrimary} loading="lazy" />
                      <ProductMedia src={item.hoverImage} alt="" className={productStyles.suggestImgHover} loading="lazy" aria-hidden="true" />
                    </>
                  ) : (
                    <ProductMedia src={item.image} alt={item.name} className={productStyles.suggestImg} loading="lazy" />
                  )}
                  
                  <div className={productStyles.suggestOverlay}>
                    {(() => {
                      const { isMadeToOrder, isSoldOut } = getCardFulfillmentSummary(item);
                      return (
                        <QuickViewButton
                          name={item.name}
                          note={isSoldOut ? "Sold out" : isMadeToOrder ? "Made to order" : null}
                          onClick={() => setQuickViewPiece(item)}
                        />
                      );
                    })()}
                  </div>
                </div>

              </div>
                <div className={productStyles.suggestInfo}>
                  <h3 className={productStyles.suggestName}>{item.name}</h3>
                  <p className={productStyles.suggestPrice}>{formatPrice(item.price)}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
