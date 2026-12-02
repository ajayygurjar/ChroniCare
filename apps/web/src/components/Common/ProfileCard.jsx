// A person's details as label/value pairs. `action` (a link or button) sits next to the title.
const ProfileCard = ({ title, profileData, fields = [], action }) => (
  <div className="cc-card">
    {action ? (
      <div className="cc-card-head">
        <div className="cc-eyebrow">{title}</div>
        {action}
      </div>
    ) : (
      <div className="cc-eyebrow">{title}</div>
    )}
    <dl className="cc-kv">
      {fields.map(({ key, label, transform, fallback }) => {
        const value = transform ? transform(profileData) : profileData[key];
        return (
          <div key={label} style={{ display: 'contents' }}>
            <dt>{label}</dt>
            <dd className={value ? '' : 'empty'}>{value || fallback || 'Not provided'}</dd>
          </div>
        );
      })}
    </dl>
  </div>
);

export default ProfileCard;
