"use client";
import { useState, useEffect, useLayoutEffect, useSyncExternalStore, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { toggleCart } from "./CartDrawer";
import SearchDrawer from "./SearchDrawer";
import CurrencySelect from "./CurrencySelect";
import NavMegaMenu, { type MegaMenuKey } from "./NavMegaMenu";
import { cartStore } from "@/store/cartStore";
import { authStore } from "@/store/authStore";
import { wishlistStore, type WishlistItem } from "@/store/wishlistStore";
import type { CartItem } from "@/store/cartStore";
import styles from "./Nav.module.css";

/** Pages with no dark hero — nav must use dark type from the start. */
function usesLightNavChrome(pathname: string): boolean {
  if (
    pathname === "/privacy" ||
    pathname === "/shipping" ||
    pathname === "/checkout" ||
    pathname === "/account" ||
    pathname.startsWith("/account/") ||
    pathname === "/report-issue" ||
    pathname === "/contact" ||
    pathname === "/orders" ||
    pathname === "/wishlist"
  ) {
    return true;
  }
  if (pathname.startsWith("/shop/") && pathname !== "/shop/") return true;
  return false;
}

const EMPTY_CART: CartItem[] = [];
const EMPTY_WISHLIST: WishlistItem[] = [];

type NavLinkItem = { label: string; href: string; menu?: MegaMenuKey };

const leftNavLinks: NavLinkItem[] = [
  { label: "Story", href: "/story" },
  { label: "Men", href: "/shop?wear=men", menu: "men" },
  { label: "Women", href: "/shop?wear=women", menu: "women" },
  { label: "Collections", href: "/collection", menu: "collections" },
];

const rightNavLinks: NavLinkItem[] = [
  { label: "Custom", href: "/custom", menu: "custom" },
  { label: "Bespoke", href: "/bespoke" },
  { label: "Events", href: "/events" },
  { label: "Contact", href: "/contact" },
];

const ChevronIcon = () => (
  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 9l6 6 6-6" />
  </svg>
);

const navLinks = [...leftNavLinks, ...rightNavLinks];

const BagIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
    <line x1="3" y1="6" x2="21" y2="6"/>
    <path d="M16 10a4 4 0 01-8 0"/>
  </svg>
);

const HeartIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
  </svg>
);

const PersonIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
    <circle cx="12" cy="7" r="4"/>
  </svg>
);

const SearchIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7"/>
    <line x1="20.5" y1="20.5" x2="16" y2="16"/>
  </svg>
);

const ICONS = ["cart", "wishlist", "profile"] as const;
type IconType = typeof ICONS[number];

export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeIcon, setActiveIcon] = useState<IconType>("cart");
  const [iconVisible, setIconVisible] = useState(true);
  const [iconMenuOpen, setIconMenuOpen] = useState(false);
  const [isTouchNav, setIsTouchNav] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  // Desktop/tablet dropdown (Men, Women, Collections, Custom)
  const [megaKey, setMegaKey] = useState<MegaMenuKey | null>(null);
  const megaTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearMegaTimer = useCallback(() => {
    if (megaTimer.current) clearTimeout(megaTimer.current);
    megaTimer.current = null;
  }, []);
  const openMega = useCallback((key: MegaMenuKey) => {
    clearMegaTimer();
    // Small delay so sweeping the cursor across the bar doesn't flash menus open.
    megaTimer.current = setTimeout(() => setMegaKey(key), 90);
  }, [clearMegaTimer]);
  const closeMegaSoon = useCallback(() => {
    clearMegaTimer();
    megaTimer.current = setTimeout(() => setMegaKey(null), 160);
  }, [clearMegaTimer]);
  const closeMega = useCallback(() => {
    clearMegaTimer();
    setMegaKey(null);
  }, [clearMegaTimer]);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const iconSlotRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const items = useSyncExternalStore(cartStore.subscribe, cartStore.getCart, () => EMPTY_CART);
  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
  const wishlistItems = useSyncExternalStore(wishlistStore.subscribe, wishlistStore.getItems, () => EMPTY_WISHLIST);
  const wishlistCount = wishlistItems.length;
  const user = useSyncExternalStore(authStore.subscribe, authStore.getUser, () => null);
  const initials = user ? authStore.getInitials() : "";

  /** Layout effect: read scroll before paint to avoid one frame of wrong logo / nav colors. */
  useLayoutEffect(() => {
    const getScrollY = () =>
      window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
    const handleScroll = () => setScrolled(getScrollY() > 40);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen]);

  useEffect(() => {
    const mq =
      typeof window !== "undefined" ? window.matchMedia("(hover: none) and (pointer: coarse)") : null;
    const apply = () => setIsTouchNav(Boolean(mq?.matches));
    apply();
    if (!mq) return;
    mq.addEventListener?.("change", apply);
    return () => mq.removeEventListener?.("change", apply);
  }, []);

  useEffect(() => {
    if (!iconMenuOpen) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!iconSlotRef.current) return;
      if (iconSlotRef.current.contains(t)) return;
      setIconMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIconMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [iconMenuOpen]);

  // Rotate icons every 7 seconds
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setIconVisible(false);
      setTimeout(() => {
        setActiveIcon((prev) => {
          const idx = ICONS.indexOf(prev);
          return ICONS[(idx + 1) % ICONS.length];
        });
        setIconVisible(true);
      }, 300);
    }, 7000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const pathname = usePathname();
  const lightChrome = usesLightNavChrome(pathname);
  const megaOpen = megaKey !== null;
  const darkType = scrolled || lightChrome || megaOpen;

  // Close the dropdown on navigation and on Escape.
  useEffect(() => {
    queueMicrotask(() => setMegaKey(null));
  }, [pathname]);
  useEffect(() => {
    if (!megaOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeMega(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [megaOpen, closeMega]);
  useEffect(() => () => clearMegaTimer(), [clearMegaTimer]);

  const handleIconClick = () => {
    // Reset timer on manual click
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setIconVisible(false);
      setTimeout(() => {
        setActiveIcon((prev) => {
          const idx = ICONS.indexOf(prev);
          return ICONS[(idx + 1) % ICONS.length];
        });
        setIconVisible(true);
      }, 300);
    }, 7000);
  };

  const renderIcon = () => {
    const cls = `${styles.rotatingIcon} ${iconVisible ? styles.iconVisible : styles.iconHidden}`;

    if (activeIcon === "cart") {
      return (
        <button className={`${styles.iconBtn} ${cls}`} aria-label="Cart" onClick={() => { toggleCart(); handleIconClick(); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
            <line x1="3" y1="6" x2="21" y2="6"/>
            <path d="M16 10a4 4 0 01-8 0"/>
          </svg>
          {totalItems > 0 && <span className={styles.cartBadge}>{totalItems}</span>}
        </button>
      );
    }

    if (activeIcon === "wishlist") {
      return (
        <Link href="/wishlist" className={`${styles.iconBtn} ${cls}`} aria-label="Wishlist" onClick={handleIconClick}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
          </svg>
          {wishlistCount > 0 && <span className={styles.cartBadge}>{wishlistCount}</span>}
        </Link>
      );
    }

    // profile
    if (user) {
      return (
        <Link href="/account" className={`${styles.iconBtn} ${cls} ${styles.avatarBtn}`} aria-label="Account" onClick={handleIconClick}>
          <span className={styles.avatar}>{initials}</span>
        </Link>
      );
    }

    return (
      <Link href="/account" className={`${styles.iconBtn} ${cls}`} aria-label="Sign In" onClick={handleIconClick}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
          <circle cx="12" cy="7" r="4"/>
        </svg>
      </Link>
    );
  };

  return (
    <>
      <header
        className={`${styles.nav} ${darkType ? styles.darkType : ""} ${scrolled || megaOpen ? styles.scrolled : ""}`}
        onMouseLeave={closeMegaSoon}
      >
        <div className={styles.inner}>
          <button
            className={`${styles.hamburger} ${menuOpen ? styles.hamburgerOpen : ""}`}
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            id="hamburger-btn"
          >
            <span />
            <span />
            <span />
          </button>

          <Link href="/" className={styles.logo} aria-label="JOEY THE BRAND homepage">
            {/*
              Stack both logo assets and cross-fade — swapping a single Image src + key remounted the
              node and caused a visible glitch on refresh when scroll state updated.
            */}
            <span className={styles.logoStack}>
              <Image
                src="/logo-white-trim.png"
                alt=""
                width={139}
                height={40}
                priority
                className={`${styles.logoImg} ${styles.logoLayer} ${darkType ? styles.logoLayerHidden : styles.logoLayerVisible}`}
              />
              <Image
                src="/logo-black-trim.png"
                alt=""
                width={355}
                height={107}
                priority
                className={`${styles.logoImg} ${styles.logoLayer} ${darkType ? styles.logoLayerVisible : styles.logoLayerHidden}`}
              />
            </span>
          </Link>

          <nav className={styles.centerLinks} aria-label="Primary navigation">
            {navLinks.map((l) =>
              l.menu ? (
                <div
                  key={l.href}
                  className={`${styles.navItem} ${megaKey === l.menu ? styles.navItemOpen : ""}`}
                  onMouseEnter={() => openMega(l.menu!)}
                >
                  <Link href={l.href} className={styles.navLink} onClick={closeMega}>
                    {l.label}
                  </Link>
                  <button
                    type="button"
                    className={styles.navChevron}
                    aria-label={`${megaKey === l.menu ? "Close" : "Open"} ${l.label} menu`}
                    aria-expanded={megaKey === l.menu}
                    aria-controls={`mega-${l.menu}`}
                    onClick={() => (megaKey === l.menu ? closeMega() : (clearMegaTimer(), setMegaKey(l.menu!)))}
                  >
                    <ChevronIcon />
                  </button>
                </div>
              ) : (
                <Link key={l.href} href={l.href} className={styles.navLink} onMouseEnter={closeMegaSoon}>
                  {l.label}
                </Link>
              ),
            )}
          </nav>

          <div className={styles.actions}>
            <CurrencySelect variant="header" />
            <button type="button" className={styles.iconBtn} aria-label="Search" aria-expanded={searchOpen} onClick={() => setSearchOpen(true)}>
              <SearchIcon size={21} />
            </button>
            <Link href="/account" className={`${styles.iconBtn} ${user ? styles.avatarBtn : ""}`} aria-label={user ? "Account" : "Sign in"}>
              {user ? <span className={styles.avatar}>{initials}</span> : <PersonIcon size={21} />}
            </Link>
            <Link href="/wishlist" className={styles.iconBtn} aria-label="Wishlist">
              <HeartIcon size={20} />
              {wishlistCount > 0 && <span className={styles.cartBadge}>{wishlistCount}</span>}
            </Link>
            <button type="button" className={styles.iconBtn} aria-label="Bag" onClick={() => toggleCart()}>
              <BagIcon size={21} />
              {totalItems > 0 && <span className={styles.cartBadge}>{totalItems}</span>}
            </button>
          </div>

          <div className={styles.mobileActions}>
            <div
              className={`${styles.iconSlot} ${iconMenuOpen ? styles.iconSlotOpen : ""}`}
              ref={iconSlotRef}
            >
              <div
                className={styles.iconWrapper}
                onClickCapture={(e) => {
                  const isMobileWidth = typeof window !== "undefined" && window.innerWidth <= 640;
                  if (!isTouchNav && !isMobileWidth) return;
                  e.preventDefault();
                  e.stopPropagation();
                  setIconMenuOpen((o) => !o);
                }}
              >
                {renderIcon()}
              </div>
              <div className={styles.iconDropdown}>
                <button className={styles.dropdownItem} onClick={() => { setIconMenuOpen(false); setSearchOpen(true); }} aria-label="Search">
                  <SearchIcon size={18} />
                  <span>Search</span>
                </button>
                <button className={styles.dropdownItem} onClick={() => { toggleCart(); handleIconClick(); }} aria-label="Cart">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
                    <line x1="3" y1="6" x2="21" y2="6"/>
                    <path d="M16 10a4 4 0 01-8 0"/>
                  </svg>
                  <span>Cart {totalItems > 0 && `(${totalItems})`}</span>
                </button>
                <Link href="/wishlist" className={styles.dropdownItem} onClick={handleIconClick}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill={wishlistCount > 0 ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
                  </svg>
                  <span>Wishlist {wishlistCount > 0 && `(${wishlistCount})`}</span>
                </Link>
                <Link href="/account" className={styles.dropdownItem} onClick={handleIconClick}>
                  {user ? (
                    <>
                      <span className={styles.dropdownAvatar}>{initials}</span>
                      <span>{user.name}</span>
                    </>
                  ) : (
                    <>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                        <circle cx="12" cy="7" r="4"/>
                      </svg>
                      <span>Sign In</span>
                    </>
                  )}
                </Link>
              </div>
            </div>
          </div>
        </div>
        <NavMegaMenu
          openKey={megaKey}
          onNavigate={closeMega}
          onPointerEnter={clearMegaTimer}
          onPointerLeave={closeMegaSoon}
        />
      </header>

      <SearchDrawer open={searchOpen} onClose={closeSearch} />

      {/* Mobile fullscreen menu */}
      <div className={`${styles.mobileMenu} ${menuOpen ? styles.mobileMenuOpen : ""}`} role="dialog" aria-modal="true">
        <div className={styles.mobileMenuHeader}>
          <Link href="/" className={styles.mobileMenuLogo} onClick={() => setMenuOpen(false)}>
            <Image
              src="/white%20logo.png"
              alt="JOEY THE BRAND"
              width={560}
              height={112}
              className={styles.mobileLogoImg}
              sizes="560px"
            />
          </Link>
        </div>
        <div className={styles.mobileMenuInner}>
          <p className={styles.mobileMenuLabel}>Menu</p>
          <nav className={styles.mobileNav}>
            {leftNavLinks.map((l, i) => (
              <Link key={l.href} href={l.href} className={styles.mobileNavLink}
                onClick={() => setMenuOpen(false)} style={{ animationDelay: `${i * 0.08}s` }}>
                {l.label}
              </Link>
            ))}
            <Link href="/" className={styles.mobileNavLink}
              onClick={() => setMenuOpen(false)} style={{ animationDelay: `${leftNavLinks.length * 0.08}s` }}>
              Home
            </Link>
            {rightNavLinks.map((l, i) => (
              <Link key={l.href} href={l.href} className={styles.mobileNavLink}
                onClick={() => setMenuOpen(false)} style={{ animationDelay: `${(i + leftNavLinks.length + 1) * 0.08}s` }}>
                {l.label}
              </Link>
            ))}
            <button className={styles.closeBtn} onClick={() => setMenuOpen(false)}
              style={{ animationDelay: "0.45s" }}>
              Close
            </button>
          </nav>
          <div className={styles.mobileCurrency}>
            <p className={styles.mobileMenuLabel}>Currency</p>
            <CurrencySelect variant="pills" />
          </div>
          <p className={styles.mobileMenuTagline}>Power. Precision. Presence.</p>
        </div>
      </div>
    </>
  );
}
