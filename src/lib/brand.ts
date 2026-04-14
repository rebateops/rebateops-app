export const brandName = "RebateOps";
export const brandEmail = "hello@rebateops.co";
export const brandWebsite = "https://rebateops.co";
export const brandDomain = "rebateops.co";
export const brandTagline = "Paperwork support for HVAC rebate contractors";
export const brandDescriptor = "Cleaner packets. Fewer missing-document chases.";
export const brandPromise =
  "Prepare cleaner packets, surface blockers sooner, and keep the next office action clear.";
export const brandSafeClaims =
  "No approval guarantees, no fixed-timeline promises, and no autonomous filing claims.";

type BrandSignatureInput = {
  senderName?: string;
  title?: string;
};

export function formatBrandSignature(input?: BrandSignatureInput) {
  const senderName = input?.senderName?.trim();
  const title = input?.title?.trim();
  const lines = [];

  if (senderName && senderName.toLowerCase() !== brandName.toLowerCase()) {
    lines.push(senderName);
  }

  if (title) {
    lines.push(title);
  }

  lines.push(brandName, brandTagline, brandEmail, brandWebsite);

  return lines.join("\n");
}

export function formatBrandSignatureHtml(input?: BrandSignatureInput) {
  const senderName = input?.senderName?.trim();
  const title = input?.title?.trim();
  const header = [];

  if (senderName && senderName.toLowerCase() !== brandName.toLowerCase()) {
    header.push(`<strong>${senderName}</strong>`);
  }

  if (title) {
    header.push(title);
  }

  return [
    ...header,
    `<strong>${brandName}</strong>`,
    brandTagline,
    `<a href="${brandWebsite}" style="color:#1f7064;text-decoration:none;">${brandWebsite.replace(
      "https://",
      "",
    )}</a>`,
    `<a href="mailto:${brandEmail}" style="color:#1f7064;text-decoration:none;">${brandEmail}</a>`,
  ].join("<br />");
}
