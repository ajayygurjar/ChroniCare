import { Link } from "react-router-dom";
import { LuActivity, LuCheck } from "react-icons/lu";

// The split screen shared by login, sign-up and password reset: a branded pane with a few
// reassuring points on the left, the form on the right.
const AuthShell = ({ title, points, children }) => (
  <div className="cc-split">
    <aside className="cc-pane">
      <Link to="/" className="cc-logo">
        <span className="cc-mark" aria-hidden="true">
          <LuActivity />
        </span>
        ChroniCare
      </Link>
      <div>
        <h1>{title}</h1>
        <ul>
          {points.map((point) => (
            <li key={point}>
              <LuCheck aria-hidden="true" />
              {point}
            </li>
          ))}
        </ul>
      </div>
      <small style={{ opacity: 0.7 }}>© ChroniCare</small>
    </aside>

    <section className="cc-form-side">
      <div className="cc-form-box">{children}</div>
    </section>
  </div>
);

export default AuthShell;
