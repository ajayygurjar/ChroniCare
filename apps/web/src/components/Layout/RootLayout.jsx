import { Outlet, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import Header from "./Header";
import Sidebar from "./SideBar";
import TabBar from "./TabBar";
import { useProfile } from "../../hooks/useProfile";

const FULL_PAGE = ["/auth", "/forgot-password", "/reset-password"];

const RootLayout = () => {
  const { token, role } = useSelector((state) => state.auth);
  const { pathname } = useLocation();
  const { profile } = useProfile();

  // The auth screens are full-page split layouts with their own logo.
  if (FULL_PAGE.includes(pathname)) return <Outlet />;

  const signedIn = !!token;

  return (
    <div className={signedIn ? "cc-has-tabbar" : undefined}>
      <Header profile={profile} />
      <div className={`cc-layout${signedIn ? " has-side" : ""}`}>
        {signedIn && <Sidebar role={role} profile={profile} />}
        <main className={signedIn ? "cc-main" : undefined} style={{ minWidth: 0 }}>
          <Outlet />
        </main>
      </div>
      {signedIn && <TabBar role={role} />}
    </div>
  );
};

export default RootLayout;
