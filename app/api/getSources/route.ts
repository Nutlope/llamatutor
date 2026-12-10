import { NextResponse } from "next/server";
import { Exa } from "exa-js";

let excludedSites = ["youtube.com"];

type FirecrawlResult = {
  url: string;
  title?: string;
  description?: string;
  markdown?: string;
};

export async function POST(request: Request) {
  let { question } = await request.json();

  const finalQuestion = `what is ${question}`;

  const provider = process.env.SEARCH_PROVIDER ?? "exa";
  const FIRECRAWL_API_KEY = process.env["FIRECRAWL_API_KEY"];

  if (provider === "firecrawl" && FIRECRAWL_API_KEY) {
    const response = await fetch("https://api.firecrawl.dev/v2/search", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${FIRECRAWL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: finalQuestion,
        limit: 9,
        scrapeOptions: { formats: ["markdown"], onlyMainContent: true },
        origin: "llamatutor",
      }),
    });

    if (!response.ok) {
      throw new Error(`Firecrawl search failed: ${response.status}`);
    }

    const { data } = await response.json();
    const webResults: FirecrawlResult[] = data?.web ?? [];

    let mappedResults = webResults
      .filter(
        (result) => !excludedSites.some((site) => result.url.includes(site)),
      )
      .map((result) => ({
        name: result.title,
        url: result.url,
        content: (result.markdown ?? result.description ?? "").slice(0, 10000),
      }));

    return NextResponse.json(mappedResults);
  }

  const EXA_API_KEY = process.env["EXA_API_KEY"];
  if (!EXA_API_KEY) {
    throw new Error("EXA_API_KEY is required");
  }

  const exa = new Exa(EXA_API_KEY);

  const results = await exa.searchAndContents(finalQuestion, {
    numResults: 9,
    excludeDomains: excludedSites,
    text: { maxCharacters: 10000 },
  });

  let mappedResults = results.results.map((result) => ({
    name: result.title,
    url: result.url,
    content: result.text,
  }));

  return NextResponse.json(mappedResults);
}
