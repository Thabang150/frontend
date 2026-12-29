import { DashboardRouteLayout } from '../../../components/dashboard-route-layout';

export default function WebsiteLayout({ children }: { children: React.ReactNode }) {
  return <DashboardRouteLayout>{children}</DashboardRouteLayout>;
}
