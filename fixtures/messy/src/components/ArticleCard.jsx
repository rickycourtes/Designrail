export function ArticleCard({ post }) {
  const isNew = post.age < 3;
  return (
    <div className="panel article">
      <img className="cover" src={post.cover} alt="" />
      <div className="panel-body">
        <h3 className="heading">{post.title}</h3>
        <p className="subtle">{post.excerpt}</p>
        <a className="submit-button" href={post.url}>Read</a>
      </div>
    </div>
  );
}
