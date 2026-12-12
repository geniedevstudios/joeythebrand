import Image from "next/image";
import styles from "./PickMePeek.module.css";

/** Class for the button the character sits on. */
export const pickMeButtonClass = styles.btn;

/**
 * The JOEY character perched on the top-left of the "Pick Me" (add to bag) button,
 * forearms resting on its top edge, the same way the quick view button has one.
 */
export default function PickMePeek() {
  return (
    <Image
      src="/pickme-peek.webp"
      alt=""
      aria-hidden="true"
      width={420}
      height={424}
      sizes="80px"
      className={styles.peek}
      draggable={false}
    />
  );
}
