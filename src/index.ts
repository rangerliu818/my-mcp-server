import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// 如果你用的是 ESM (tsx/src/index.ts)，需要这样获取 __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 1. 计算两个向量的余弦相似度
function cosineSimilarity(vecA: number[], vecB: number[]) {
  const dotProduct = vecA.reduce((sum, a, i) => sum + a * vecB[i], 0);
  const magA = Math.sqrt(vecA.reduce((sum, a) => sum + a * a, 0));
  const magB = Math.sqrt(vecB.reduce((sum, b) => sum + b * b, 0));
  return dotProduct / (magA * magB);
}

// 2. 调用 DashScope 获取 Embedding 的函数
async function getEmbedding(text: string) {
  const response = await fetch('https://dashscope.aliyuncs.com/api/v1/services/embeddings/text-embedding/text-embedding-v3', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.DASHSCOPE_API_KEY}` // 确保你有这个环境变量
    },
    body: JSON.stringify({
      model: "text-embedding-v3",
      input: { texts: [text] },
      parameters: { text_type: "query" }
    })
  });
  const data = await response.json();
  return data.output.embeddings[0].embedding as number[];
}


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
  "根据当前天气温度提供穿搭建议",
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


server.tool(
  "search-knowledge",
  "使用语义搜索查询本地手册...",
  { query: z.string().describe("用户的问题，如：锅里有沉淀怎么办") },
  async ({ query }) => {
    console.error(`[Log] 正在知识库中搜索关于: ${query} 的内容`);

    // 简化版 RAG：目前我们直接读取整个 md 文件
    // 宏观思考：未来文件多了，这里会换成向量搜索（Vector Search）
    const filePath = path.join(__dirname, "..", "knowledge", "yukihira_pot.md");
    console.error(`[Debug] 尝试读取文件: ${filePath}`);


    try {
      if (!fs.existsSync(filePath)) {
        console.error(`[Error] 文件不存在！`);
        return { content: [{ type: "text", text: "系统找不到知识库文件，请检查路径。" }] };
      }
      const content = fs.readFileSync(filePath, "utf-8");
      // 这里我们可以做一个简单的字符串匹配，模拟“检索”过程
      // 如果文件很大，我们只返回相关的段落

      const chunks = content.split(/\n(?=## )/);

      // 1. 获取问题的向量
      const queryVector = await getEmbedding(query);

      // 2. 计算每个 Chunk 与问题的相似度
      const scoredChunks = await Promise.all(chunks.map(async (chunk) => {
        const chunkVector = await getEmbedding(chunk.substring(0, 500)); // 采样前500字计算语义
        return {
          text: chunk,
          score: cosineSimilarity(queryVector, chunkVector)
        };
      }));

      // 3. 按相似度从高到低排序，取最相关的两个
      const topChunks = scoredChunks
        .sort((a, b) => b.score - a.score)
        .slice(0, 2);

      // 设定一个阈值，比如 0.5，如果相似度太低说明真没提到
      if (topChunks[0].score < 0.5) {
        return { content: [{ type: "text", text: "手册中似乎没有提到相关内容。" }] };
      }

      return {
        content: [{
          type: "text",
          text: `通过语义搜索找到最相关的参考：\n\n${topChunks.map(c => c.text).join('\n---\n')}`
        }]
      };
    } catch (error) {
      console.error(`[Error] 读取失败: ${error}`);
      return {
        content: [{ type: "text", text: "读取知识库时发生错误。" }],
      };
    }
  }
);

// 4. 启动服务器（使用 Stdio 传输）
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("🚀 MCP Server 已启动并等待指令...");
}

main().catch(console.error);