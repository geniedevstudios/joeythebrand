import { SkeletonBlock, SkeletonLine, SkeletonStatus } from "@/components/Skeleton";
import styles from "@/app/shop/ShopClient.module.css";

/** The shop's product grid while it loads. Eight cards fill whole rows at two and four across. */
export function ShopProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <>
      <SkeletonStatus label="Loading pieces" />
      <div className={styles.grid} aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <article key={i} className={styles.card}>
            <div className={styles.imageWrapOuter}>
              <SkeletonBlock fill />
            </div>
            <div className={styles.info}>
              <span className={styles.category} />
              <h2 className={styles.name}><SkeletonLine width={["58%", "72%", "46%", "64%"][i % 4]} /></h2>
              <div className={styles.priceRow}>
                <span className={styles.price} style={{ flex: 1 }}><SkeletonLine width="34%" /></span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
