import { routeId,rpcRoute } from "@/lib/workflow-api";
export async function POST(req:Request,{params}:{params:Promise<{resolutionId:string}>}){return rpcRoute(req,"admin_approve_resolution","ADMIN",{p_resolution_id:await routeId(params,"resolutionId")});}
