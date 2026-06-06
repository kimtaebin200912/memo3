/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// Ensure the API key exists
const apiKey = process.env.GEMINI_API_KEY || "";
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route: Check typos using Gemini 3.5 Flash
  app.post("/api/check-typos", async (req, res) => {
    try {
      const { content } = req.body;
      if (!content || typeof content !== "string" || content.trim() === "") {
        return res.json({ success: true, typos: [] });
      }

      if (!ai) {
        // Return dummy / structured helpful guidance when API key is missing
        return res.status(400).json({
          success: false,
          error: "Gemini API Key가 설정되지 않았습니다. AI Studio 설정을 확인해주세요."
        });
      }

      // We request the model to find typos, spelling mistakes, grammars in Korean,
      // and provide corrections in a structured JSON schema.
      const prompt = `다음 본문을 분석하여 한글 오타, 맞춤법 오류, 또는 부자연스러운 문장 구조를 찾고 교정 제안을 생성해줘:\n\n"""\n${content}\n"""`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: "너는 탁월한 맞춤법 및 오타 교정 전문가야. 제공된 한국어 텍스트에서 명백한 오타(철자 오류), 띄어쓰기 오류, 맞춤법에 어긋나는 단어를 찾아내어 교정 대상과 추천 교정 단어, 그에 대한 명쾌하고 짧은 이유를 JSON 리스트 형태로 반환해줘. 문맥상 괜찮은 단어는 지적하지 마오.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            description: "오타 교정 제안 리스트",
            items: {
              type: Type.OBJECT,
              properties: {
                original: {
                  type: Type.STRING,
                  description: "오류가 발견된 본문 내의 원본 단어 또는 짧은 구절 (대치할 수 있도록 본문에 포함된 글자와 정확히 일치해야 함)"
                },
                suggested: {
                  type: Type.STRING,
                  description: "추천하는 교정 단어 또는 구절"
                },
                explanation: {
                  type: Type.STRING,
                  description: "간단하고 명확한 맞춤법 설명 또는 교정 이유"
                }
              },
              required: ["original", "suggested", "explanation"]
            }
          }
        }
      });

      const responseText = response.text || "[]";
      let typos = [];
      try {
        typos = JSON.parse(responseText.trim());
      } catch (parseError) {
        console.error("Failed to parse Gemini JSON output:", responseText, parseError);
        typos = [];
      }

      return res.json({ success: true, typos });
    } catch (err: any) {
      console.error("Typos check api error:", err);
      return res.status(500).json({
        success: false,
        error: err.message || "오타를 확인하는 동안 서버 이상이 발생했습니다."
      });
    }
  });

  // Vite middleware setup for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
