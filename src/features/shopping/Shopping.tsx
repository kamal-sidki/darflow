import { Check, ChevronRight, Pencil, ShoppingBag, ShoppingBasket, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ItemEditor } from "../../components/ItemEditor";
import { Button, CheckToggle, Confirm, Empty, IconButton, PageTitle } from "../../components/ui";
import { useHousehold } from "../../hooks/household";
import { categories, lists, type Category, type Product, type ShoppingList } from "../../types";
import { id } from "../../utils/dates";

function ProductEditor({ product, list, onClose }: { product?: Product; list: ShoppingList; onClose: () => void }) {
  const { upsert, remove, change, today, notify } = useHousehold();
  const [category, setCategory] = useState<Category | "">(product?.category ?? "");
  const [destination, setDestination] = useState(product?.list ?? list);

  return <ItemEditor title={product ? "Modifier le produit" : "Ajouter un produit"} name={product?.name} quantity={product?.quantity}
    onClose={onClose} onSave={(name, quantity) => {
      upsert("products", { id: product?.id ?? id(), name, quantity, category, checked: product?.checked ?? false, list: destination });
      notify(product ? "Produit enregistré" : "Produit ajouté aux courses");
      onClose();
    }} onDelete={product && (() => {
      remove("products", product.id);
      notify("Produit supprimé");
      onClose();
    })}>
    <div className="form-columns">
      <label>Catégorie <small>facultative</small><select value={category} onChange={event => setCategory(event.target.value as Category | "")}>
        <option value="">Sans catégorie</option>
        {categories.map(name => <option key={name}>{name}</option>)}
      </select></label>
      <label>Liste<select value={destination} onChange={event => setDestination(event.target.value as ShoppingList)}>
        {Object.entries(lists).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
    </div>
    {product && <Button variant="secondary" onClick={() => {
      const item = { id: id(), name: product.name, quantity: product.quantity, checked: false, date: today };
      change(current => {
        const exists = current.bring.some(need =>
          !need.checked && need.date <= today && need.name.toLocaleLowerCase("fr") === item.name.toLocaleLowerCase("fr") && need.quantity === item.quantity,
        );
        return exists ? current : { ...current, bring: [...current.bring, item] };
      });
      notify("Disponible dans « À ramener »");
      onClose();
    }}><ShoppingBag size={17} /> Ajouter à « À ramener »</Button>}
  </ItemEditor>;
}

export default function Shopping() {
  const { data, upsert, change, notify } = useHousehold();
  const [params, setParams] = useSearchParams();
  const [list, setList] = useState<ShoppingList>("today");
  const [editing, setEditing] = useState<Product>();
  const [confirm, setConfirm] = useState(false);
  const active = data.products.filter(product => product.list === list);
  const pending = active.filter(product => !product.checked);
  const purchased = active.filter(product => product.checked);
  const bringCount = data.bring.filter(item => !item.checked).length;
  const close = () => { setEditing(undefined); if (params.has("ajout")) setParams({}, { replace: true }); };

  const row = (product: Product) => <li className={`item-row ${product.checked ? "item-checked" : ""}`} key={product.id}>
    <CheckToggle checked={product.checked} label={`${product.checked ? "Décocher" : "Acheter"} ${product.name}`}
      onToggle={() => upsert("products", { ...product, checked: !product.checked })} />
    <div className="item-copy"><strong>{product.name}</strong>{product.category && <small>{product.category}</small>}</div>
    {product.quantity && <span className="quantity">{product.quantity}</span>}
    <IconButton icon={Pencil} label={`Modifier ${product.name}`} onClick={() => setEditing(product)} />
  </li>;

  return <div className="feature-page">
    <PageTitle icon={ShoppingBasket} title="Courses" description="Vos listes, pour aujourd’hui et les jours à venir."
      action="Ajouter un produit" onAction={() => setParams({ ajout: "1" })} />

    <Link className="inline-card sage" to="/a-ramener"><span className="mini-icon"><ShoppingBag size={20} /></span>
      <div><strong>À ramener ce soir</strong><small>{bringCount} {bringCount === 1 ? "besoin en cours" : "besoins en cours"}</small></div><ChevronRight size={19} /></Link>

    <div className="segments" aria-label="Listes de courses">
      {(Object.entries(lists) as [ShoppingList, string][]).map(([key, label]) =>
        <button key={key} type="button" aria-pressed={key === list} onClick={() => setList(key)}>{label}</button>)}
    </div>
    <div className="list-heading"><h2>{lists[list]}</h2><span>{pending.length} {pending.length === 1 ? "produit restant" : "produits restants"}</span></div>
    {pending.length ? <ul className="surface item-list">{pending.map(row)}</ul> :
      <Empty icon={ShoppingBasket} title={purchased.length ? "Toutes les courses sont faites" : "Cette liste est vide"}>Ajoutez un produit quand vous en avez besoin.</Empty>}
    {purchased.length > 0 && <section className="list-section">
      <div className="list-heading"><h2><Check size={19} /> Achetés</h2><Button variant="secondary" onClick={() => setConfirm(true)}><Trash2 size={16} /> Vider</Button></div>
      <ul className="surface item-list">{purchased.map(row)}</ul>
    </section>}
    {(editing || params.has("ajout")) && <ProductEditor key={editing?.id ?? "new"} product={editing} list={list} onClose={close} />}
    {confirm && <Confirm title="Vider les produits achetés ?" action="Vider" onClose={() => setConfirm(false)} onConfirm={() => {
      change(current => ({ ...current, products: current.products.filter(item => item.list !== list || !item.checked) }));
      setConfirm(false);
      notify("Produits achetés supprimés");
    }}>Les produits cochés de cette liste seront supprimés.</Confirm>}
  </div>;
}
