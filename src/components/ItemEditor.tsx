import { useState, type ReactNode } from "react";
import { Button, Sheet } from "./ui";

export function ItemEditor({ title, name = "", quantity = "", onClose, onSave, children, onDelete }:
  { title: string; name?: string; quantity?: string; onClose: () => void; onSave: (name: string, quantity: string) => void; children?: ReactNode; onDelete?: () => void }) {
  const [itemName, setName] = useState(name);
  const [itemQuantity, setQuantity] = useState(quantity);
  return <Sheet title={title} onClose={onClose}>
    <form className="form" onSubmit={event => {
      event.preventDefault();
      if (itemName.trim()) onSave(itemName.trim(), itemQuantity.trim());
    }}>
      <label>Nom<input value={itemName} onChange={event => setName(event.target.value)} placeholder="Ex. Pain frais" maxLength={100} required data-autofocus /></label>
      <label>Quantité <small>facultative</small><input value={itemQuantity} onChange={event => setQuantity(event.target.value)} placeholder="Ex. 1 kg" maxLength={35} /></label>
      {children}
      <div className="sheet-actions">
        {onDelete && <Button variant="danger" onClick={onDelete}>Supprimer</Button>}
        <Button type="submit">{name ? "Enregistrer" : "Ajouter"}</Button>
      </div>
    </form>
  </Sheet>;
}
