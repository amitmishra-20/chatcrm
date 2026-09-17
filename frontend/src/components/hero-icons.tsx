import type { ComponentType, SVGProps } from "react";
import * as Outline from "@heroicons/react/24/outline";
import * as Solid from "@heroicons/react/24/solid";

export type IconProps = {
  size?: number | string;
  weight?: "regular" | "bold" | "fill" | "duotone" | "light" | "thin" | string;
  className?: string;
  color?: string;
} & Omit<SVGProps<SVGSVGElement>, "color">;

type HeroIcon = ComponentType<SVGProps<SVGSVGElement>>;

// ponytail: single adapter so every call site keeps <Icon size weight />;
// heroicons only accept className. `weight="fill"` -> solid set, else outline.
function hero(Out: HeroIcon, Sol: HeroIcon): ComponentType<IconProps> {
  return function HeroIcon({ size = 24, weight, className, color, style, ...rest }: IconProps) {
    const Cmp = weight === "fill" ? Sol : Out;
    return (
      <Cmp
        className={className}
        style={{ width: size, height: size, ...(color ? { color } : {}), ...style }}
        {...rest}
      />
    );
  };
}

export const ArrowBendUpLeft = hero(Outline.ArrowUturnLeftIcon, Solid.ArrowUturnLeftIcon);
export const ArrowClockwise = hero(Outline.ArrowPathIcon, Solid.ArrowPathIcon);
export const ArrowLeft = hero(Outline.ArrowLeftIcon, Solid.ArrowLeftIcon);
export const ArrowRight = hero(Outline.ArrowRightIcon, Solid.ArrowRightIcon);
export const ArrowSquareOut = hero(Outline.ArrowTopRightOnSquareIcon, Solid.ArrowTopRightOnSquareIcon);
export const ArrowsVertical = hero(Outline.ArrowsUpDownIcon, Solid.ArrowsUpDownIcon);
export const Bell = hero(Outline.BellIcon, Solid.BellIcon);
export const BellSimple = hero(Outline.BellIcon, Solid.BellIcon);
export const Buildings = hero(Outline.BuildingOfficeIcon, Solid.BuildingOfficeIcon);
export const Camera = hero(Outline.CameraIcon, Solid.CameraIcon);
export const CaretDown = hero(Outline.ChevronDownIcon, Solid.ChevronDownIcon);
export const Funnel = hero(Outline.FunnelIcon, Solid.FunnelIcon);
export const CaretLeft = hero(Outline.ChevronLeftIcon, Solid.ChevronLeftIcon);
export const CaretRight = hero(Outline.ChevronRightIcon, Solid.ChevronRightIcon);
export const CaretUp = hero(Outline.ChevronUpIcon, Solid.ChevronUpIcon);
export const ChartBar = hero(Outline.ChartBarIcon, Solid.ChartBarIcon);
export const ChatCircle = hero(Outline.ChatBubbleOvalLeftIcon, Solid.ChatBubbleOvalLeftIcon);
export const Chats = hero(Outline.ChatBubbleLeftRightIcon, Solid.ChatBubbleLeftRightIcon);
export const ChatsTeardrop = hero(Outline.ChatBubbleLeftRightIcon, Solid.ChatBubbleLeftRightIcon);
export const Check = hero(Outline.CheckIcon, Solid.CheckIcon);
export const CheckCircle = hero(Outline.CheckCircleIcon, Solid.CheckCircleIcon);
export const CheckFat = hero(Outline.CheckBadgeIcon, Solid.CheckBadgeIcon);
export const Checks = hero(Outline.CheckIcon, Solid.CheckIcon);
export const CircleNotch = hero(Outline.ArrowPathIcon, Solid.ArrowPathIcon);
export const Clock = hero(Outline.ClockIcon, Solid.ClockIcon);
export const ClockCounterClockwise = hero(Outline.ClockIcon, Solid.ClockIcon);
export const Copy = hero(Outline.ClipboardIcon, Solid.ClipboardIcon);
export const CreditCard = hero(Outline.CreditCardIcon, Solid.CreditCardIcon);
export const CurrencyCircleDollar = hero(Outline.BanknotesIcon, Solid.BanknotesIcon);
export const Database = hero(Outline.CircleStackIcon, Solid.CircleStackIcon);
export const DotsThree = hero(Outline.EllipsisHorizontalIcon, Solid.EllipsisHorizontalIcon);
export const DotsThreeVertical = hero(Outline.EllipsisVerticalIcon, Solid.EllipsisVerticalIcon);
export const Download = hero(Outline.ArrowDownTrayIcon, Solid.ArrowDownTrayIcon);
export const Envelope = hero(Outline.EnvelopeIcon, Solid.EnvelopeIcon);
export const EnvelopeSimple = hero(Outline.EnvelopeIcon, Solid.EnvelopeIcon);
export const Eye = hero(Outline.EyeIcon, Solid.EyeIcon);
export const EyeSlash = hero(Outline.EyeSlashIcon, Solid.EyeSlashIcon);
export const File = hero(Outline.DocumentIcon, Solid.DocumentIcon);
export const FileCsv = hero(Outline.DocumentTextIcon, Solid.DocumentTextIcon);
export const FileText = hero(Outline.DocumentTextIcon, Solid.DocumentTextIcon);
export const Folder = hero(Outline.FolderIcon, Solid.FolderIcon);
export const Gear = hero(Outline.Cog8ToothIcon, Solid.Cog8ToothIcon);
export const HandWaving = hero(Outline.HandRaisedIcon, Solid.HandRaisedIcon);
export const HardDrive = hero(Outline.ServerIcon, Solid.ServerIcon);
export const Image = hero(Outline.PhotoIcon, Solid.PhotoIcon);
export const ImageSquare = hero(Outline.PhotoIcon, Solid.PhotoIcon);
export const Info = hero(Outline.InformationCircleIcon, Solid.InformationCircleIcon);
export const Key = hero(Outline.KeyIcon, Solid.KeyIcon);
export const Lightning = hero(Outline.BoltIcon, Solid.BoltIcon);
export const Link = hero(Outline.LinkIcon, Solid.LinkIcon);
export const List = hero(Outline.Bars3Icon, Solid.Bars3Icon);
export const Lock = hero(Outline.LockClosedIcon, Solid.LockClosedIcon);
export const MagnifyingGlass = hero(Outline.MagnifyingGlassIcon, Solid.MagnifyingGlassIcon);
export const Microphone = hero(Outline.MicrophoneIcon, Solid.MicrophoneIcon);
export const Minus = hero(Outline.MinusIcon, Solid.MinusIcon);
export const MinusCircle = hero(Outline.MinusCircleIcon, Solid.MinusCircleIcon);
export const Moon = hero(Outline.MoonIcon, Solid.MoonIcon);
export const Package = hero(Outline.CubeIcon, Solid.CubeIcon);
export const Palette = hero(Outline.PaintBrushIcon, Solid.PaintBrushIcon);
export const PaperPlaneRight = hero(Outline.PaperAirplaneIcon, Solid.PaperAirplaneIcon);
export const PaperPlaneTilt = hero(Outline.PaperAirplaneIcon, Solid.PaperAirplaneIcon);
export const Paperclip = hero(Outline.PaperClipIcon, Solid.PaperClipIcon);
export const PencilSimple = hero(Outline.PencilIcon, Solid.PencilIcon);
export const Phone = hero(Outline.PhoneIcon, Solid.PhoneIcon);
export const Play = hero(Outline.PlayIcon, Solid.PlayIcon);
export const Plus = hero(Outline.PlusIcon, Solid.PlusIcon);
export const PlusCircle = hero(Outline.PlusCircleIcon, Solid.PlusCircleIcon);
export const Power = hero(Outline.PowerIcon, Solid.PowerIcon);
export const PushPin = hero(Outline.MapPinIcon, Solid.MapPinIcon);
export const Receipt = hero(Outline.ReceiptPercentIcon, Solid.ReceiptPercentIcon);
export const SealCheck = hero(Outline.CheckBadgeIcon, Solid.CheckBadgeIcon);
export const ShareFat = hero(Outline.ShareIcon, Solid.ShareIcon);
export const Shield = hero(Outline.ShieldCheckIcon, Solid.ShieldCheckIcon);
export const ShieldCheck = hero(Outline.ShieldCheckIcon, Solid.ShieldCheckIcon);
export const ShieldWarning = hero(Outline.ShieldExclamationIcon, Solid.ShieldExclamationIcon);
export const ShoppingBag = hero(Outline.ShoppingBagIcon, Solid.ShoppingBagIcon);
export const ShoppingCart = hero(Outline.ShoppingCartIcon, Solid.ShoppingCartIcon);
export const SidebarSimple = hero(Outline.RectangleGroupIcon, Solid.RectangleGroupIcon);
export const SignOut = hero(Outline.ArrowLeftEndOnRectangleIcon, Solid.ArrowLeftEndOnRectangleIcon);
export const Smiley = hero(Outline.FaceSmileIcon, Solid.FaceSmileIcon);
export const Sparkle = hero(Outline.SparklesIcon, Solid.SparklesIcon);
export const SpeakerSimpleHigh = hero(Outline.SpeakerWaveIcon, Solid.SpeakerWaveIcon);
export const SquaresFour = hero(Outline.Squares2X2Icon, Solid.Squares2X2Icon);
export const StackSimple = hero(Outline.Square2StackIcon, Solid.Square2StackIcon);
export const Storefront = hero(Outline.BuildingStorefrontIcon, Solid.BuildingStorefrontIcon);
export const Sun = hero(Outline.SunIcon, Solid.SunIcon);
export const Tag = hero(Outline.TagIcon, Solid.TagIcon);
export const Trash = hero(Outline.TrashIcon, Solid.TrashIcon);
export const TrendDown = hero(Outline.ArrowTrendingDownIcon, Solid.ArrowTrendingDownIcon);
export const TrendUp = hero(Outline.ArrowTrendingUpIcon, Solid.ArrowTrendingUpIcon);
export const Upload = hero(Outline.ArrowUpTrayIcon, Solid.ArrowUpTrayIcon);
export const User = hero(Outline.UserIcon, Solid.UserIcon);
export const UserCheck = hero(Outline.IdentificationIcon, Solid.IdentificationIcon);
export const UserCircle = hero(Outline.UserCircleIcon, Solid.UserCircleIcon);
export const UserPlus = hero(Outline.UserPlusIcon, Solid.UserPlusIcon);
export const Users = hero(Outline.UsersIcon, Solid.UsersIcon);
export const UsersThree = hero(Outline.UserGroupIcon, Solid.UserGroupIcon);
export const Wallet = hero(Outline.WalletIcon, Solid.WalletIcon);
export const Warning = hero(Outline.ExclamationTriangleIcon, Solid.ExclamationTriangleIcon);
export const WarningCircle = hero(Outline.ExclamationCircleIcon, Solid.ExclamationCircleIcon);
export const WhatsappLogo = hero(Outline.ChatBubbleOvalLeftIcon, Solid.ChatBubbleOvalLeftIcon);
export const WifiHigh = hero(Outline.WifiIcon, Solid.WifiIcon);
export const WifiSlash = hero(Outline.SignalSlashIcon, Solid.SignalSlashIcon);
export const X = hero(Outline.XMarkIcon, Solid.XMarkIcon);
export const XCircle = hero(Outline.XCircleIcon, Solid.XCircleIcon);