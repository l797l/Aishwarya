import { FACE } from './face.js'
export default function Face(props) {
  return <div {...props} dangerouslySetInnerHTML={{ __html: FACE }} />
}
