import type { Request } from "express";

const mobilePattern = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile/i;

export function detectMobileRequest(req: Request) {
  const chMobile = req.headers["sec-ch-ua-mobile"];
  if (typeof chMobile === "string" && chMobile.includes("?1")) {
    return true;
  }

  const userAgent = req.headers["user-agent"] ?? "";
  return mobilePattern.test(userAgent);
}
