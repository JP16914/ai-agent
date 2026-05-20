import { NextResponse } from "next/server";
import { handleAgentChatRequest, mapAgentChatError } from "@/lib/agent-chat";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const reply = await handleAgentChatRequest(body);

    return NextResponse.json(reply);
  } catch (error) {
    const mapped = mapAgentChatError(error);

    return NextResponse.json(mapped.body, {
      status: mapped.status
    });
  }
}
