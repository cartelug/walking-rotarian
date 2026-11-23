import fs from 'node:fs';
import {validateSiteSettings} from '../assets/platform/github-model.js';
import {applyCurrentWalk} from '../lib/admin-content.mjs';

export const websiteSettings = validateSiteSettings(JSON.parse(fs.readFileSync(new URL('./settings.json', import.meta.url), 'utf8')));

// Site-wide settings. Change things here, then run:  node build.mjs
// Text between [square brackets](/like-this/) becomes a link. Paths that start
// with "/" are inside this site; paths that start with https:// go elsewhere.

export const site = {
  name: "The Walking Rotarian",
  person: "Mbanda Shyaka",
  alsoPublishedAs: "Shyaka Mbanda",
  tagline: "Every step has a story.",
  motto: "One man. Extraordinary journeys. Meaningful change.",
  description:
    "Mbanda Shyaka, the Walking Rotarian. Long walks for education, peace and community in Uganda and beyond, with the sources behind every claim.",
  lang: "en",

  // Set the real web address when it is known (for example https://example.org).
  // It can also be given when building:  SITE_URL=https://example.org node build.mjs
  // Until it is set, the site leaves out the sitemap and the absolute share links.
  url: (process.env.SITE_URL || "").replace(/\/+$/, ""),

  // Search engines may list the site. Build with NOINDEX=1 to ask them not to
  // (useful while the owner is still reviewing).
  indexing: !process.env.NOINDEX,

  // Where enquiries from the form go.
  //  - formEndpoint: the address of a form service or script that accepts a POST.
  //    When it is set, the form sends the message itself and shows whether it arrived.
  //  - email: used when no endpoint is set. The form opens the visitor's own
  //    email app with the message ready, and says plainly that nothing is sent
  //    until they press Send there.
  // The email below is the public campaign address published by PCI. Replace it
  // with the booking address when the owner confirms one.
  formEndpoint: process.env.FORM_ENDPOINT || "",
  // Public server address only. Credentials stay in the backend environment.
  apiUrl: (process.env.API_URL || "").replace(/\/+$/, ""),
  // The Google Apps Script web app that saves /walk/ registrations to a private Sheet.
  // Set it with the WALK_ENDPOINT repository variable (see integrations/walk-registrations/README.md).
  // When empty, the walk form prepares a WhatsApp message instead.
  walkEndpoint: /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(process.env.WALK_ENDPOINT || "") ? process.env.WALK_ENDPOINT : "",
  email: websiteSettings.email,

  // Donations open WhatsApp with a message ready, addressed to Mbanda Shyaka.
  // Digits only, with the country code and no plus sign. No money is handled by this site.
  whatsapp: websiteSettings.whatsapp,

  publishing: {
    repository: 'https://github.com/cartelug/walking-rotarian',
    journalForm: 'https://github.com/cartelug/walking-rotarian/issues/new?template=journal.yml',
    productForm: 'https://github.com/cartelug/walking-rotarian/issues/new?template=product.yml',
    progressForm: 'https://github.com/cartelug/walking-rotarian/issues/new?template=progress.yml',
    connectionsForm: 'https://github.com/cartelug/walking-rotarian/issues/new?template=connections.yml',
  },

  nav: [
    { label: "Walk with me", href: "/walk/" },
    { label: "Live journal", href: "/live/" },
    { label: "Journeys", href: "/journeys/" },
    { label: "His story", href: "/his-story/" },
    { label: "Media", href: "/media/" },
    { label: "Community", href: "/community/" },
    { label: "Shop", href: "/shop/" },
    { label: "Get involved", href: "/get-involved/" },
  ],

  reviewed: "2 November 2026",
  fontCredit: {
    text: "Fonts made from",
    linkText: "Web Fonts",
    url: "https://www.onlinewebfonts.com",
    tail: "is licensed by CC BY 4.0",
  },
};

// The one walk the "Support the current walk" button points to.
// Everything about the current campaign lives here and nowhere else.
export const currentWalk = applyCurrentWalk({
  name: "Walk for Education 2026",
  route: "Nairobi to UCU–Kagando University College",
  purpose:
    "Support for UCU–Kagando University College and Kagando Nursery & Primary School, through a five-year education mission convened by Pamodzi Community Initiative (PCI) Uganda.",
  distance: "About 1,100 km",
  distanceBasis: "Planned route (campaign figure). Not distance walked.",
  status: "Underway",
  statusNote:
    "The campaign team has confirmed the walk is underway. Dates, towns and kilometres will be added here once they are confirmed.",
  lastVerifiedUpdate: null, // set to a date such as "2026-11-10" when a dated stage update is approved
  image: "portrait",
  imageAlt: "Mbanda Shyaka, smiling, wearing a black headwrap and a grey polo shirt.",
  imageCaption: "Mbanda Shyaka. Photograph supplied for the Walk for Education campaign.",
  journeySlug: "walk-for-education",
  // Official campaign sources stay available; donation calls to action use our own flow.
  url: "https://pamodzici.com/walk-for-education/",
  takePartUrl: "https://pamodzici.com/take-part/",
  contributeUrl: "/donate/?purpose=education",
});
