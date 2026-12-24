import Cursor from "@/components/Cursor";
import Header from "@/components/Header";
import Loader from "@/components/Loader";
import Logo from "@/components/Logo";
import Name from "@/components/Name";
import { pieces } from "@/components/pieces";
import ReadCost from "@/components/ReadCost";
import { about, projects, site } from "@/content/site";

export default function Page() {
  return (
    <>
      <Loader />
      <Header />
      <main>
        <Name />

        <section id="about" className="about" data-tone="white">
          <h2>{about.heading}</h2>
          <div className="about-body">
            <p>{about.body}</p>
            <dl>
              {about.facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <ReadCost />
        </section>

        <section id="projects" aria-label="Projects">
          {projects.map((p) => {
            const Piece = pieces[p.id];
            return (
              <article key={p.id} data-tone={p.tone}>
                <div className="head">
                  <h2>{p.title}</h2>
                  <p>{p.text}</p>
                </div>
                <Piece />
                <details>
                  <summary>Read the part that matters</summary>
                  <p>{p.file}</p>
                  <pre tabIndex={0}>
                    <code>{p.code}</code>
                  </pre>
                </details>
              </article>
            );
          })}
        </section>
      </main>
      <footer data-tone="black">
        <Logo title={site.name} />
        <div>
          <a className="mail" href={`mailto:${site.email}`}>
            {site.email}
          </a>
          <ul>
            {site.links.map((l) => (
              <li key={l.label}>
                <a href={l.href} target="_blank" rel="noreferrer">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </footer>
      <Cursor />
    </>
  );
}
