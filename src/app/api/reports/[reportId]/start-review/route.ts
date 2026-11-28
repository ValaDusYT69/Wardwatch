import { z } from "zod";
import { apiError } from "@/lib/api";
import { rpcRoute } from "@/lib/workflow-api";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ reportId: string }> },
) {
  try {
    const reportId = z.string().uuid().parse((await params).reportId);
    return rpcRoute(request, "admin_start_report_review", "ADMIN", {
      p_report_id: reportId,
    });
  } catch (error) {
    return apiError(error);
  }
}
