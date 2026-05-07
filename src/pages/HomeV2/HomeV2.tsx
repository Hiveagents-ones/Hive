import './HomeV2.css';
import '@/pages/HomePage/HomePage.css';
import '@/components/RequirementsLayout/RequirementsLayout.css';
import { DashboardGrid } from './DashboardGrid';

export default function HomeV2() {
  return (
    <div className="homev2-root">
      <DashboardGrid />
    </div>
  );
}
