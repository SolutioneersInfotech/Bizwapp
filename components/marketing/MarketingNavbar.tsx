"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronDown, Menu, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  PRODUCT_MENU_ITEMS,
  RESOURCES_MENU_ITEMS,
  SOLUTIONS_MENU_ITEMS,
} from "@/lib/marketing-data";

type OpenMenu = "product" | "solutions" | "resources" | null;

export function MarketingNavbar() {
  const { isAuthenticated, user } = useAuth();
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  const toggleMenu = (menu: Exclude<OpenMenu, null>) => {
    setOpenMenu((prev) => (prev === menu ? null : menu));
  };

  return (
    <header
      ref={navRef}
      className={`sticky top-0 z-50 w-full transition-all duration-200 ${
        scrolled
          ? "border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md shadow-sm"
          : "border-b border-transparent bg-[#F8FAFC]/90 backdrop-blur-sm"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A] rounded-lg"
          >
            <Image
              src="/BIZWAPP.png"
              alt="BizWapp Logo"
              width={34}
              height={34}
              className="rounded-lg"
              priority
            />
            <span className="font-heading text-xl font-bold tracking-tight text-[#0F172A]">
              bizwapp
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
            {/* Product Mega Menu */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "product"}
                onClick={() => toggleMenu("product")}
                className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-[#475569] hover:bg-slate-100 hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A]"
              >
                <span>Product</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${openMenu === "product" ? "rotate-180" : ""}`}
                />
              </button>
              {openMenu === "product" && (
                <div className="absolute left-0 top-full mt-2 w-[540px] rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xl">
                  <div className="grid grid-cols-2 gap-2">
                    {PRODUCT_MENU_ITEMS.map((item) => (
                      <a
                        key={item.title}
                        href={item.href}
                        onClick={() => setOpenMenu(null)}
                        className="rounded-xl p-3 hover:bg-[#F8FAFC] transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#0F172A]">
                            {item.title}
                          </span>
                          {item.badge && (
                            <span className="rounded-full bg-[#D1FAE5] px-2 py-0.5 text-[10px] font-semibold text-[#064E3B]">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                          {item.description}
                        </p>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Solutions Mega Menu */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "solutions"}
                onClick={() => toggleMenu("solutions")}
                className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-[#475569] hover:bg-slate-100 hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A]"
              >
                <span>Solutions</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${openMenu === "solutions" ? "rotate-180" : ""}`}
                />
              </button>
              {openMenu === "solutions" && (
                <div className="absolute left-0 top-full mt-2 w-[500px] rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xl">
                  <div className="grid grid-cols-2 gap-2">
                    {SOLUTIONS_MENU_ITEMS.map((item) => (
                      <a
                        key={item.id}
                        href={item.href}
                        onClick={() => setOpenMenu(null)}
                        className="rounded-xl p-3 hover:bg-[#F8FAFC] transition-colors"
                      >
                        <p className="text-sm font-semibold text-[#0F172A]">{item.title}</p>
                        <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                          {item.summary}
                        </p>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/#pricing"
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#475569] hover:bg-slate-100 hover:text-[#0F172A]"
            >
              Pricing
            </Link>

            {/* Resources Dropdown */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={openMenu === "resources"}
                onClick={() => toggleMenu("resources")}
                className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-[#475569] hover:bg-slate-100 hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A]"
              >
                <span>Resources</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${openMenu === "resources" ? "rotate-180" : ""}`}
                />
              </button>
              {openMenu === "resources" && (
                <div className="absolute left-0 top-full mt-2 w-80 rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xl">
                  <div className="space-y-1">
                    {RESOURCES_MENU_ITEMS.map((item) => (
                      <Link
                        key={item.title}
                        href={item.href}
                        onClick={() => setOpenMenu(null)}
                        className="block rounded-xl p-3 hover:bg-[#F8FAFC] transition-colors"
                      >
                        <p className="text-sm font-semibold text-[#0F172A]">{item.title}</p>
                        <p className="mt-0.5 text-xs text-[#475569]">{item.description}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/#enterprise"
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#475569] hover:bg-slate-100 hover:text-[#0F172A]"
            >
              Enterprise
            </Link>
          </nav>
        </div>

        {/* Desktop Auth / CTA */}
        <div className="hidden lg:flex items-center gap-3">
          {isAuthenticated && user ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00875A] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#064E3B] transition-colors"
            >
              <span>Go to Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3.5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-slate-100 transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00875A] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#064E3B] transition-colors"
              >
                <span>Get started</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Drawer Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A]"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E2E8F0] bg-white px-4 py-5 shadow-lg">
          <nav aria-label="Mobile" className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <a
                href="#capabilities"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-[#F8FAFC] px-3 py-2.5 text-sm font-medium text-[#0F172A]"
              >
                Product
              </a>
              <a
                href="#solutions"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-[#F8FAFC] px-3 py-2.5 text-sm font-medium text-[#0F172A]"
              >
                Solutions
              </a>
              <a
                href="#pricing"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-[#F8FAFC] px-3 py-2.5 text-sm font-medium text-[#0F172A]"
              >
                Pricing
              </a>
              <Link
                href="/tools/whatsapp-link-generator"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-[#F8FAFC] px-3 py-2.5 text-sm font-medium text-[#0F172A]"
              >
                Free Tools
              </Link>
              <a
                href="#enterprise"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-[#F8FAFC] px-3 py-2.5 text-sm font-medium text-[#0F172A]"
              >
                Enterprise
              </a>
              <a
                href="#faq"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-[#F8FAFC] px-3 py-2.5 text-sm font-medium text-[#0F172A]"
              >
                FAQ
              </a>
            </div>
            <div className="flex flex-col gap-2 pt-2 border-t border-[#E2E8F0]">
              {isAuthenticated && user ? (
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex justify-center items-center gap-1.5 rounded-lg bg-[#00875A] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Go to Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/signup"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex justify-center items-center gap-1.5 rounded-lg bg-[#00875A] px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Get started
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex justify-center rounded-lg border border-[#E2E8F0] px-4 py-2.5 text-sm font-semibold text-[#0F172A]"
                  >
                    Log in
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
