'use client';
import Link from 'next/link';
import { Mail, Phone, MapPin, Bike, Utensils, Home, Shirt, Building2 } from 'lucide-react';
import Logo from '@/public/image/Drovo-logo-white.png';
import Image from 'next/image';
import { AppleIcon, GooglePlayIcon } from '@/components/icons/BrandIcons';
import { REAL_ESTATE_URL } from '@/lib/links';

// When the mobile apps are published, paste their store links here.
// While a link is empty, the badge shows as "coming soon" and is not clickable.
const APP_LINKS = {
  ios: '',      // e.g. 'https://apps.apple.com/app/...'
  android: '',  // e.g. 'https://play.google.com/store/apps/details?id=...'
};

// Parent company (CAC-registered)
const PARENT_COMPANY = 'Wealthy Realm International Limited';
const PARENT_RC      = '8757404';
const PARENT_URL     = 'https://wealthyrealmint.com/';

const FOOTER_LINKS = {
  explore: [
    { label: 'Food & Delivery',   href: '/categories/food',    icon: Utensils, external: false },
    { label: 'Real Estate',       href: REAL_ESTATE_URL,       icon: Home,     external: true },   // opens the real estate site in a new tab
    { label: 'Fashion & Fabric',  href: '/categories/fashion', icon: Shirt,    external: false },
  ],
  vendors: [
    { label: 'Become a Vendor',       href: '/auth/signup' },
    { label: 'Vendor Dashboard',      href: '/vendor/dashboard' },
    { label: 'Add a Product',         href: '/vendor/products/new' },
    { label: 'Vendor Setup Guide',    href: '/vendor/guide' },
  ],
  riders: [
    { label: 'Become a Rider',        href: '/rider/signup' },
    { label: 'Rider Dashboard',       href: '/rider/dashboard' },
    { label: 'Rider Login',           href: '/rider/login' },
  ],
  company: [
    { label: 'Privacy Policy',        href: '/privacy' },
    { label: 'Terms of Service',      href: '/terms' },
    { label: 'Shipping Policy',       href: '/terms#shipping' },
  ],
};

function StoreBadge({ href, icon, small, name }: { href: string; icon: React.ReactNode; small: string; name: string }) {
  const inner = (
    <>
      <span className="w-5 h-5 flex-shrink-0 text-white">{icon}</span>
      <span className="leading-tight text-left">
        <span className="block text-[9px] text-gray-400">{small}</span>
        <span className="block text-xs font-bold text-gray-100">{name}</span>
      </span>
    </>
  );
  const cls = 'flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700 transition-colors';

  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${cls} hover:border-orange-500`} aria-label={`${small} ${name}`}>
      {inner}
    </a>
  ) : (
    <div className={`${cls} opacity-70 cursor-default`} title="Coming soon" aria-label={`${name} (coming soon)`}>
      {inner}
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="bg-gray-950 text-white pt-16 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-10 mb-12">

          {/* Brand — takes 2 cols on md */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 mb-5">
              <Image src={Logo} alt="Drovo Logo" className="h-[30px] w-auto object-contain" />
            </div>
            <p className="text-gray-400 text-sm leading-relaxed mb-5 max-w-xs">
              Africa's marketplace for food & fashion. Connecting local vendors with customers across the continent.
            </p>
            {/* Contact */}
            <ul className="space-y-2.5 text-sm text-gray-400">
              <li className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-orange-500 flex-shrink-0" />
                <span>Lagos, Nigeria</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-orange-500 flex-shrink-0" />
                <span>+234 814 975 1518</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-orange-500 flex-shrink-0" />
                <span>drovoapp@gmail.com</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Building2 className="w-4 h-4 text-orange-500 flex-shrink-0 mt-0.5" />
                <span>
                  A property of{' '}
                  <a href={PARENT_URL} target="_blank" rel="noopener noreferrer"
                    className="font-semibold text-gray-200 hover:text-orange-400 transition-colors">
                    {PARENT_COMPANY}
                  </a>
                  <br />
                  <span className="text-xs text-gray-500">RC Number: {PARENT_RC}</span>
                </span>
              </li>
            </ul>
          </div>

          {/* Explore */}
          <div>
            <h3 className="font-bold text-white mb-4 text-sm uppercase tracking-wider">Explore</h3>
            <ul className="space-y-2.5 text-sm text-gray-400">
              {FOOTER_LINKS.explore.map(({ label, href, icon: Icon, external }) => (
                <li key={href}>
                  {external ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-orange-400 transition-colors">
                      <Icon className="w-4 h-4 text-orange-500 flex-shrink-0" /> {label}
                    </a>
                  ) : (
                    <Link href={href} className="inline-flex items-center gap-2 hover:text-orange-400 transition-colors">
                      <Icon className="w-4 h-4 text-orange-500 flex-shrink-0" /> {label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* For Vendors */}
          <div>
            <h3 className="font-bold text-white mb-4 text-sm uppercase tracking-wider">For Vendors</h3>
            <ul className="space-y-2.5 text-sm text-gray-400">
              {FOOTER_LINKS.vendors.map(({ label, href }) => (
                <li key={href}>
                  <Link href={href} className="hover:text-orange-400 transition-colors">{label}</Link>
                </li>
              ))}
            </ul>
          </div>

          {/* For Riders */}
          <div>
            <h3 className="font-bold text-white mb-4 text-sm uppercase tracking-wider">
              <span className="flex items-center gap-2"><Bike className="w-4 h-4 text-green-400" /> For Riders</span>
            </h3>
            <ul className="space-y-2.5 text-sm text-gray-400">
              {FOOTER_LINKS.riders.map(({ label, href }) => (
                <li key={href}>
                  <Link href={href} className="hover:text-green-400 transition-colors">{label}</Link>
                </li>
              ))}
            </ul>

            {/* Rider CTA */}
            <Link href="/rider/signup"
              className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 text-xs font-bold hover:bg-green-500/20 transition-all">
              <Bike className="w-3.5 h-3.5" /> Join as Rider →
            </Link>

            {/* App badges */}
            <div className="mt-5 flex flex-wrap gap-2">
              <StoreBadge href={APP_LINKS.ios}     icon={<AppleIcon className="w-5 h-5" />}      small="Download on the" name="App Store" />
              <StoreBadge href={APP_LINKS.android} icon={<GooglePlayIcon className="w-5 h-5" />} small="Get it on"       name="Google Play" />
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="pt-8 border-t border-gray-800 space-y-4 text-sm text-gray-500">
          {/* Parent company notice */}
          <p className="text-xs leading-relaxed text-center sm:text-left">
            Drovo is a property of{' '}
            <a href={PARENT_URL} target="_blank" rel="noopener noreferrer"
              className="font-semibold text-gray-300 hover:text-orange-400 transition-colors">
              {PARENT_COMPANY}
            </a>
            , a company registered with the Corporate Affairs Commission (CAC) of Nigeria. RC Number: {PARENT_RC}.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <p>© {new Date().getFullYear()} Drovo. All rights reserved.</p>
            <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
              {FOOTER_LINKS.company.map(({ label, href }) => (
                <Link key={href} href={href} className="hover:text-orange-400 transition-colors">{label}</Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}