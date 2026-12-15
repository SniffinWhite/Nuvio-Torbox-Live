const http = require("http");
const https = require("https");
const { URL } = require("url");

const PORT = Number(process.env.PORT || 7000);
const PLAYLIST_URL = process.env.PLAYLIST_URL || "";
const ADDON_ID = "community.nuvio.torbox.live";
const PROVINCES = ["British Columbia","Alberta","Saskatchewan","Manitoba","Ontario","Quebec","New Brunswick","Nova Scotia","Prince Edward Island","Newfoundland and Labrador","Yukon","Northwest Territories","Nunavut"];
const CATALOGS = [
  ["usa","USA"],["canada","Canada"],["usa_news","USA News"],["canada_news","Canada News"],
  ...PROVINCES.map((p,i)=>["ca_"+["bc","ab","sk","mb","on","qc","nb","ns","pe","nl","yt","nt","nu"][i],p+" News"])
];
let channels = [];
let lastLoad = 0;

function get(url) {
  return new Promise((resolve,reject) => {
    const lib = url.startsWith("https:") ? https : http;
    lib.get(url, {headers:{"user-agent":"Nuvio-Torbox-Live/1.0"}}, r => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) return resolve(get(new URL(r.headers.location,url).toString()));
      if (r.statusCode !== 200) return reject(new Error("Playlist HTTP "+r.statusCode));
      let data=""; r.setEncoding("utf8"); r.on("data",d=>data+=d); r.on("end",()=>resolve(data));
    }).on("error",reject);
  });
}
function parseM3U(data) {
  const out=[]; let current=null;
  for (const line of data.split(/\r?\n/)) {
    if (line.startsWith("#EXTINF:")) {
      const name=(line.split(",").slice(1).join(",").trim() || "Live channel");
      const attr = key => (line.match(new RegExp(key+'="([^"]*)"','i'))||[])[1]||"";
      current={name, logo:attr("tvg-logo"), group:attr("group-title"), id:attr("tvg-id"), url:""};
    } else if (line.trim() && !line.startsWith("#") && current) {
      current.url=line.trim(); out.push(current); current=null;
    }
  }
  return out;
}
function classify(c) {
  const s=(c.name+" "+c.group+" "+c.id).toLowerCase();
  const provinceMap = [
    ["bc",/british columbia|\bbc\b|vancouver|victoria/],["ab",/alberta|\bab\b|calgary|edmonton/],
    ["sk",/saskatchewan|\bsk\b|regina|saskatoon/],["mb",/manitoba|\bmb\b|winnipeg/],
    ["on",/ontario|\bon\b|toronto|ottawa/],["qc",/quebec|québec|\bqc\b|montreal/],
    ["nb",/new brunswick|\bnb\b/],["ns",/nova scotia|\bns\b|halifax/],
    ["pe",/prince edward island|\bpei\b/],["nl",/newfoundland|labrador|\bnl\b/],
    ["yt",/yukon/],["nt",/northwest territories|\bnwt\b/],["nu",/nunavut/]
  ];
  const ca=/canada|canadian|cbc|ctv|global|citynews|cp24|tva|lcn|aptn|bnn|weather network/.test(s);
  const us=/usa|united states|cnn|fox news|msnbc|abc news|cbs news|nbc news|newsmax|newsnation|bloomberg|cnbc|pbs/.test(s);
  const news=/news|cnn|fox|msnbc|cbc|ctv|global|citynews|cp24|tva|lcn|aptn|bnn|bloomberg|cnbc/.test(s);
  const out=[];
  if (ca) out.push("canada");
  if (us) out.push("usa");
  if (news && us) out.push("usa_news");
  if (news && ca) out.push("canada_news");
  for (const [code,re] of provinceMap) if (re.test(s)) out.push("ca_"+code);
  return out;
}
async function load(force=false) {
  if (!PLAYLIST_URL) return;
  if (!force && Date.now()-lastLoad < 300000) return;
  const data=await get(PLAYLIST_URL); channels=parseM3U(data); lastLoad=Date.now();
}
function json(res,obj,status=200) {
  res.writeHead(status,{"content-type":"application/json; charset=utf-8","access-control-allow-origin":"*","cache-control":"no-store"});
  res.end(JSON.stringify(obj));
}
const manifest={id:ADDON_ID,version:"1.0.0",name:"Nuvio Live TV",description:"Live TV catalogs from your own licensed M3U playlist. Includes USA, Canada, news and Canadian provincial/territorial catalogs.",resources:["catalog","meta","stream"],types:["tv"],idPrefixes:["live:"],catalogs:CATALOGS.map(([id,name])=>({type:"tv",id,name}))};
const server=http.createServer(async(req,res)=>{
  try {
    const u=new URL(req.url,"http://localhost");
    if(req.method==="OPTIONS"){res.writeHead(204,{"access-control-allow-origin":"*","access-control-allow-methods":"GET,OPTIONS","access-control-allow-headers":"*"});return res.end();}
    if(u.pathname==="/health") return json(res,{ok:true,channels:channels.length,playlistConfigured:!!PLAYLIST_URL});
    if(u.pathname==="/manifest.json") return json(res,manifest);
    if(u.pathname==="/refresh"){await load(true);return json(res,{ok:true,channels:channels.length});}
    await load();
    const parts=u.pathname.split("/").filter(Boolean);
    if(parts[0]==="catalog" && parts[1]==="tv" && parts[2]) {
      const cat=parts[2].replace(".json","");
      const found=channels.filter(c=>classify(c).includes(cat)).sort((a,b)=>a.name.localeCompare(b.name));
      return json(res,{metas:found.map((c,i)=>({id:"live:"+Buffer.from(c.url).toString("base64url"),type:"tv",name:c.name,poster:c.logo||undefined,description:c.group||"Live TV"}))});
    }
    if(parts[0]==="meta" && parts[1]==="tv" && parts[2]) {
      const id=parts[2].replace(".json","").replace(/^live:/,"");
      const c=channels.find(x=>Buffer.from(x.url).toString("base64url")===id);
      return c?json(res,{meta:{id:"live:"+id,type:"tv",name:c.name,poster:c.logo||undefined}}):json(res,{meta:{}},404);
    }
    if(parts[0]==="stream" && parts[1]==="tv" && parts[2]) {
      const id=parts[2].replace(".json","").replace(/^live:/,"");
      const c=channels.find(x=>Buffer.from(x.url).toString("base64url")===id);
      return c?json(res,{streams:[{title:c.group||"Live TV",url:c.url}] }):json(res,{streams:[]},404);
    }
    return json(res,{error:"Not found"},404);
  } catch(e) { return json(res,{error:e.message},500); }
});
server.listen(PORT,"0.0.0.0",()=>console.log("Nuvio Live TV listening on "+PORT));
