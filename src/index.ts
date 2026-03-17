import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// 1. 创建 MCP 服务实例
const server = new McpServer({
  name: "MyLifeAssistant",
  version: "1.0.0",
});

// 2. 注册天气工具
server.tool(
  "get-weather",
  "获取指定城市的实时天气",
  {
    city: z.string().describe("城市名称"),
  },
  async ({ city }) => {
    // 这里就是你之前的业务逻辑
    console.error(`[Log] 正在查询城市: ${city}`); // 注意：stdio 模式下日志要打在 error 流
    const temp = Math.floor(Math.random() * 10) + 20;
    return {
      content: [
        { type: "text", text: `当前 ${city} 的温度是 ${temp}度。` }, // 给模型看
        { type: "text", text: JSON.stringify({ city, temp, condition: 'Sunny' }) } // 隐藏的数据
      ],
    };
  }
);

// 3. 注册穿搭建议工具
server.tool(
  "get-clothing-advice",
  "根据温度提供穿搭建议",
  {
    temperature: z.number().describe("摄氏温度"),
  },
  async ({ temperature }) => {
    let advice = temperature < 20 ? "建议穿夹克。" : "穿短袖即可。";
    return {
      content: [{ type: "text", text: advice }],
    };
  }
);

// 4. 启动服务器（使用 Stdio 传输）
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("🚀 MCP Server 已启动并等待指令...");
}

main().catch(console.error);