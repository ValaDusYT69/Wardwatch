import { reviewSchema } from "@/lib/validations/report"; import { routeId,rpcRoute } from "@/lib/workflow-api";
export async function POST(req:Request,{params}:{params:Promise<{resolutionId:string}>}){const {remarks}=reviewSchema.parse(await req.json());return rpcRoute(req,"admin_request_revision","ADMIN",{p_resolution_id:await routeId(params,"resolutionId"),p_remarks:remarks});}
