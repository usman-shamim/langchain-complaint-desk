import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/staff/login",
  publicRoutes: ["/staff/login"],
});

export const config = {
  matcher: ["/staff/:path*"],
};
