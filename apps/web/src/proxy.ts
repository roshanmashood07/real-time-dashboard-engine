import { auth } from "@/auth";

export const proxy = auth((request) => {
  if (request.auth) {
    return;
  }

  const loginUrl = new URL("/login", request.nextUrl);
  loginUrl.searchParams.set("callbackUrl", request.nextUrl.href);

  return Response.redirect(loginUrl);
});

export const config = {
  matcher: ["/app/:path*"]
};
