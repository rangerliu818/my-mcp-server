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
    const temperature = Math.floor(Math.random() * 10) + 20;

    // 只返回一个 text 节点，且内容是纯 JSON
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            city,
            temperature,
            condition: 'Sunny',
            unit: 'Celsius'
          })
        }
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