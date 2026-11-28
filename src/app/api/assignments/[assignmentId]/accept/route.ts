import { routeId,rpcRoute } from "@/lib/workflow-api";
export async function POST(req:Request,{params}:{params:Promise<{assignmentId:string}>}){return rpcRoute(req,"authority_accept_assignment","AUTHORITY",{p_assignment_id:await routeId(params,"assignmentId")});}
