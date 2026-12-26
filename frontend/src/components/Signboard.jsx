// The painted board of a shop. Every shop gets its own colours, picked from its id.
const PAINTS = ["red", "teal", "blue"];

function Signboard({ shop, as: Tag = "h3" }) {
  return <Tag className={`sign ${PAINTS[shop.id % PAINTS.length]}`}>{shop.name}</Tag>;
}

export default Signboard;
