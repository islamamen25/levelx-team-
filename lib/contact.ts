/** How customers reach the store. Shown in the footer and on the policy pages. The office
    address is in messages/*.json (policies.contact), because it differs by language. */

export const SUPPORT_EMAIL = "support@levelxeg.com";

/** Mobile number, 01XXXXXXXXX. It is on WhatsApp too, which is how the footer shows it. */
export const SUPPORT_PHONE = "01006521212";

/** A chat with SUPPORT_PHONE on WhatsApp (Egypt is +20, so the leading 0 becomes 20). */
export const WHATSAPP_URL = `https://wa.me/2${SUPPORT_PHONE}`;

/** The store's social accounts, shown as icons in the footer. The Facebook one is the share
    link the owner gave: it opens the "Level X" page and does not depend on the page's username. */
export const FACEBOOK_URL = "https://www.facebook.com/share/19yoUMZnxB/";
export const INSTAGRAM_URL = "https://www.instagram.com/levelxegypt";
