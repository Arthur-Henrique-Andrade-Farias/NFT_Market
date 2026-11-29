import type { ComponentProps } from 'react'
import type { NftImage as Image } from '@/contracts'

type Props = Omit<ComponentProps<'img'>, 'src' | 'srcSet'> & {
  image: Image
  /** Atributo `sizes`: largura em que a imagem é exibida. */
  sizes: string
}

/** Arte do NFT em três resoluções; o navegador escolhe pela largura exibida. */
export function NftImage({ image, sizes, alt, ...props }: Props) {
  return (
    <img
      src={image.small}
      srcSet={`${image.small} 480w, ${image.medium} 720w, ${image.large} 960w`}
      sizes={sizes}
      alt={alt}
      width={960}
      height={960}
      decoding="async"
      {...props}
    />
  )
}
