import { loadReport } from "../../../lib/data";
import ReportView from "../../components/ReportView";

export const dynamic = "force-dynamic";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadReport(Number(id));
  if (!data.report) return <div className="card">Report not found. <a href="/">Back</a></div>;
  return (<><a href="/">← Latest report</a><ReportView {...data} /></>);
}
