import { Link } from 'react-router-dom';

export default function Button({ to, href, variant = 'primary', children, className = '', type = 'button', ...props }) {
  const classes = `button button-${variant} ${className}`;
  if (to && props.disabled) return <span className={`${classes} is-disabled`} aria-disabled="true">{children}</span>;
  if (to) return <Link to={to} className={classes} {...props}>{children}</Link>;
  if (href) return <a href={href} className={classes} {...props}>{children}</a>;
  return <button type={type} className={classes} {...props}>{children}</button>;
}
