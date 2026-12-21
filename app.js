// Rasoi Rider MVP: public publishable key is intended for browser use.
// Never put a Supabase secret/service_role key in this file.
const SUPABASE_URL = "https://slsckggrkhnjsovkrqez.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_EuOlU6POyJakDoqBo4R1NA_9llez2b_";
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (id) => document.getElementById(id);
let currentUser = null;
let selectedRestaurant = null;
let cart = [];

function money(n){ return "₹" + Number(n || 0).toFixed(0); }
function message(id, text){ $(id).textContent = text; }

async function refreshSession(){
  const { data } = await supabase.auth.getSession();
  currentUser = data.session?.user || null;
  $("sessionStatus").textContent = currentUser ? (currentUser.email || "Logged in") : "Guest";
  $("logoutBtn").hidden = !currentUser;
}
supabase.auth.onAuthStateChange((_event, session) => {
  currentUser = session?.user || null;
  $("sessionStatus").textContent = currentUser ? (currentUser.email || "Logged in") : "Guest";
  $("logoutBtn").hidden = !currentUser;
});

$("signupBtn").addEventListener("click", async () => {
  const email = $("email").value.trim();
  const password = $("password").value;
  const fullName = $("fullName").value.trim();
  if(!email || password.length < 6){ message("authMessage","Email डालें और Password कम से कम 6 अक्षर का रखें।"); return; }
  const { error } = await supabase.auth.signUp({ email, password, options:{ data:{ full_name: fullName } } });
  message("authMessage", error ? error.message : "Signup request हो गई। Email confirmation माँगा जाए तो inbox में link खोलें, फिर Login करें।");
});

$("loginBtn").addEventListener("click", async () => {
  const { data, error } = await supabase.auth.signInWithPassword({ email:$("email").value.trim(), password:$("password").value });
  if(error){ message("authMessage",error.message); return; }
  currentUser = data.user;
  message("authMessage","Login सफल हुआ। अब Restaurant चुनकर Order करें।");
  await refreshSession();
});
$("logoutBtn").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  message("authMessage", error ? error.message : "Logout हो गया।");
  await refreshSession();
});

async function loadRestaurants(){
  const root = $("restaurants");
  root.innerHTML = "<p>लोड हो रहा है...</p>";
  const { data, error } = await supabase.from("restaurants").select("id,name,address").eq("is_active",true).order("name");
  if(error){ root.textContent = "Restaurant लोड नहीं हुए: " + error.message; return; }
  if(!data?.length){ root.textContent = "अभी कोई Restaurant नहीं जोड़ा गया है। Admin को पहले Restaurant और Menu जोड़ना होगा।"; return; }
  root.innerHTML = "";
  data.forEach(r => {
    const card = document.createElement("article"); card.className="item";
    const h = document.createElement("h3"); h.textContent=r.name;
    const p = document.createElement("p"); p.textContent=r.address || "Bodeli";
    const b = document.createElement("button"); b.textContent="Menu देखें";
    b.addEventListener("click",()=>loadMenu(r));
    card.append(h,p,b); root.append(card);
  });
}
async function loadMenu(restaurant){
  selectedRestaurant=restaurant; cart=[];
  $("menuHeading").textContent="Menu: "+restaurant.name;
  renderCart();
  const root=$("menu"); root.textContent="Menu लोड हो रहा है...";
  const {data,error}=await supabase.from("menu_items").select("id,name,price,description").eq("restaurant_id",restaurant.id).eq("is_available",true).order("name");
  if(error){root.textContent="Menu लोड नहीं हुआ: "+error.message;return;}
  if(!data?.length){root.textContent="इस Restaurant का Menu अभी उपलब्ध नहीं है।";return;}
  root.innerHTML="";
  data.forEach(item=>{
    const card=document.createElement("article");card.className="item";
    const h=document.createElement("h3");h.textContent=item.name;
    const p=document.createElement("p");p.textContent=(item.description||"")+(item.description?" • ":"")+money(item.price);
    const b=document.createElement("button");b.textContent="Add to Cart";
    b.addEventListener("click",()=>{const old=cart.find(x=>x.id===item.id);if(old)old.quantity++;else cart.push({id:item.id,name:item.name,price:Number(item.price),quantity:1});renderCart();});
    card.append(h,p,b);root.append(card);
  });
}
function renderCart(){
  const root=$("cartItems");root.innerHTML="";
  if(!cart.length){root.textContent="अभी cart खाली है।";$("cartTotal").textContent="Food Total: ₹0";return;}
  cart.forEach(item=>{
    const row=document.createElement("div");row.className="cartRow";
    const span=document.createElement("span");span.textContent=`${item.name} × ${item.quantity}`;
    const right=document.createElement("span");right.textContent=money(item.price*item.quantity);
    row.append(span,right);root.append(row);
  });
  const total=cart.reduce((s,x)=>s+x.price*x.quantity,0);
  $("cartTotal").textContent=`Food Total: ${money(total)} + Delivery ₹30 (प्रारंभिक शुल्क)`;
}
$("placeOrderBtn").addEventListener("click",async()=>{
  if(!currentUser){message("orderMessage","पहले Email और Password से Login करें।");return;}
  if(!selectedRestaurant || !cart.length){message("orderMessage","पहले Restaurant चुनें और Menu से खाना Cart में जोड़ें।");return;}
  const address=$("address").value.trim();
  if(address.length<8){message("orderMessage","पूरा Delivery Address लिखें।");return;}
  const phone=$("phone").value.trim();
  if(phone.length<8){message("orderMessage","सही मोबाइल नंबर लिखें।");return;}
  const {error}=await supabase.rpc("place_cod_order",{
    p_restaurant_id:selectedRestaurant.id,
    p_delivery_address:address,
    p_phone:phone,
    p_items:cart.map(x=>({menu_item_id:x.id,quantity:x.quantity}))
  });
  if(error){message("orderMessage","Order नहीं हुआ: "+error.message);return;}
  cart=[];renderCart();message("orderMessage","आपका COD Order Database में दर्ज हो गया। Restaurant की पुष्टि अभी अलग से जोड़नी है।");
});
$("refreshBtn").addEventListener("click",loadRestaurants);
(async()=>{await refreshSession();await loadRestaurants();})();
