import { NextResponse } from "next/server";
import {
  resetAdminChatSession,
  runAdminChat,
  verifyAdminRequest,
} from "../../../utils/adminAiService";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function POST(request) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth.ok) {
      return NextResponse.json(
        { success: false, error: auth.error },
        { status: auth.status, headers: corsHeaders }
      );
    }

    const body = await request.json().catch(() => ({}));
    const sessionId = typeof body?.sessionId === "string" && body.sessionId.trim()
      ? body.sessionId.trim()
      : `admin_${auth.user.id}`;

    if (body?.action === "reset") {
      resetAdminChatSession(sessionId);
      return NextResponse.json({ success: true, sessionId }, { headers: corsHeaders });
    }

    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!message) {
      return NextResponse.json(
        { success: false, error: "Please type a question for Maaz Oud AI." },
        { status: 400, headers: corsHeaders }
      );
    }

    const result = await runAdminChat({
      message: message.slice(0, 2500),
      sessionId,
    });

    return NextResponse.json(
      {
        success: true,
        reply: result.reply,
        toolsUsed: result.toolsUsed,
        sessionId: result.sessionId,
      },
      { headers: corsHeaders }
    );
  } catch (err) {
    console.error("Admin AI Route Error:", err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || "Failed to reach Gemini AI right now.",
      },
      { status: 500, headers: corsHeaders }
    );
  }
}
