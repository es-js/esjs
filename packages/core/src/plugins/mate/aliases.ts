import { invertMap } from '../../utils'
import { getToEsJS } from '../utils'
import { methods, properties } from './index'

export const report = () => 'Converts statically accessed aliases of Mate'

const members = new Map([...methods, ...properties])

export function traverse() {
  return {
    VariableDeclarator(path: any) {
      const { node, scope } = path
      const toEsJS = getToEsJS()
      const from = toEsJS ? 'Math' : 'Mate'
      const to = toEsJS ? 'Mate' : 'Math'

      if (
        node.id.type !== 'Identifier' ||
        node.init?.type !== 'Identifier' ||
        node.init.name !== from ||
        scope.getBinding(from) ||
        scope.getBinding(to)
      ) {
        return
      }

      const binding = scope.getBinding(node.id.name)
      if (!binding?.constant || binding.path !== path) {
        return
      }

      // Only translate aliases whose references are all statically known.
      // Never rename methods on an unrelated or reassigned object.
      const accessedMembers = binding.referencePaths.map((reference: any) => {
        const parent = reference.parentPath
        if (
          reference.key !== 'object' ||
          !(parent.isMemberExpression() || parent.isOptionalMemberExpression())
        ) {
          return null
        }

        const { property, computed } = parent.node
        if (!computed && property.type === 'Identifier') {
          return { propertyPath: parent.get('property'), key: 'name' }
        }
        if (computed && property.type === 'StringLiteral') {
          return { propertyPath: parent.get('property'), key: 'value' }
        }
        return null
      })

      if (accessedMembers.some((member: any) => member === null)) {
        return
      }

      const dictionary = toEsJS ? invertMap(members) : members
      node.init.name = to
      for (const { propertyPath, key } of accessedMembers) {
        const property = propertyPath.node
        const translated = dictionary.get(property[key])
        if (translated !== undefined && translated !== property[key]) {
          propertyPath.replaceWith({
            type: property.type,
            [key]: translated,
          })
        }
      }
    },
  }
}
