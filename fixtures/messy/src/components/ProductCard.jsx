export function ProductCard({ product }) {
  return (
    <div className="card product">
      <img className="thumb" src={product.image} alt="" />
      <div className="card-body">
        <h3 className="title">{product.name}</h3>
        <p className="muted">{product.price}</p>
        <button className="btn" style={{ padding: 10, marginTop: 12, color: '#fff' }}>Add to cart</button>
      </div>
    </div>
  );
}
